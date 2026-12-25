"""The Business Profile as the owner edits it: phone, website, description, opening hours, holiday hours, services with
prices, the booking link; and what Google says about it (verification, suspension, edits Google made).
Changes are public on Google Search and Maps, so the page asks the owner first.
Docs (checked 2026-12-24) in docs/DECISIONS.md, "Google: run Ads and Business Profile from RaaS"."""

import re
from datetime import date

from django.core.validators import URLValidator
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework.exceptions import ValidationError

from . import google_client as gc

DAYS = ("MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY")
PHONE = re.compile(r"^\+[1-9]\d{6,14}$")  # E.164
FIELDS = {"phone": "phoneNumbers", "website": "websiteUri", "description": "profile", "hours": "regularHours",
          "special_hours": "specialHours", "services": "serviceItems"}  # editor field: Location field (and update mask)
FROM_MASK = {v: k for k, v in FIELDS.items()}


def _hm(t):
    return f"{t.get('hours', 0):02d}:{t.get('minutes', 0):02d}"  # Google leaves out zero fields


def _time(v, field):
    m = re.fullmatch(r"(\d{1,2}):(\d{2})", str(v or ""))
    if not m or int(m[1]) > 24 or int(m[2]) > 59 or (int(m[1]) == 24 and int(m[2])):
        raise ValidationError({field: "Times look like 09:30 (24:00 = midnight)"})
    return {"hours": int(m[1]), "minutes": int(m[2])}


def _iso(d):
    return f"{d.get('year', 0):04d}-{d.get('month', 0):02d}-{d.get('day', 0):02d}"


def _paise(money):
    return int(money.get("units") or 0) * 100 + int(money.get("nanos") or 0) // 10_000_000 if money else None


def plain(loc):
    """Google's Location as the editor's fields. Structured services (Google's own list) are kept but not shown."""
    special = loc.get("specialHours", {}).get("specialHourPeriods", [])
    return {
        "phone": loc.get("phoneNumbers", {}).get("primaryPhone", ""),
        "website": loc.get("websiteUri", ""),
        "description": loc.get("profile", {}).get("description", ""),
        "hours": [{"day": p.get("openDay", ""), "open": _hm(p.get("openTime", {})), "close": _hm(p.get("closeTime", {}))}
                  for p in loc.get("regularHours", {}).get("periods", [])],
        "special_hours": [{"date": _iso(p.get("startDate", {})), "closed": bool(p.get("closed")),
                           "open": "" if p.get("closed") else _hm(p.get("openTime", {})),
                           "close": "" if p.get("closed") else _hm(p.get("closeTime", {}))} for p in special],
        "services": [{"name": i["freeFormServiceItem"].get("label", {}).get("displayName", ""), "price_paise": _paise(i.get("price"))}
                     for i in loc.get("serviceItems", []) if "freeFormServiceItem" in i],
    }


def google_body(data, current):
    """Editor fields sent -> (Location body, updateMask). Only the fields sent change."""
    body = {}
    if "phone" in data:
        if not PHONE.match(phone := str(data["phone"]).replace(" ", "")):
            raise ValidationError({"phone": "With the country code, like +919876543210"})
        body["phoneNumbers"] = {**current.get("phoneNumbers", {}), "primaryPhone": phone}
    if "website" in data:
        try:
            if site := str(data["website"]).strip():
                URLValidator(schemes=["http", "https"])(site)
        except DjangoValidationError as e:
            raise ValidationError({"website": "A web address, like https://yourclinic.in"}) from e
        body["websiteUri"] = site
    if "description" in data:
        body["profile"] = {"description": str(data["description"]).strip()}
    if "hours" in data:
        periods = []
        for h in data["hours"] or []:
            if h.get("day") not in DAYS:
                raise ValidationError({"hours": "Days are MONDAY to SUNDAY"})
            o, c = _time(h.get("open"), "hours"), _time(h.get("close"), "hours")
            if (c["hours"], c["minutes"]) <= (o["hours"], o["minutes"]):
                raise ValidationError({"hours": "Closing comes after opening"})  # ponytail: no past-midnight hours
            periods.append({"openDay": h["day"], "openTime": o, "closeDay": h["day"], "closeTime": c})
        body["regularHours"] = {"periods": periods}
    if "special_hours" in data:
        out = []
        for h in data["special_hours"] or []:
            try:
                d = date.fromisoformat(str(h.get("date")))
            except ValueError as e:
                raise ValidationError({"special_hours": "Dates look like 2026-12-25"}) from e
            day = {"year": d.year, "month": d.month, "day": d.day}
            out.append({"startDate": day, "closed": True} if h.get("closed") else {
                "startDate": day, "endDate": day, "openTime": _time(h.get("open"), "special_hours"),
                "closeTime": _time(h.get("close"), "special_hours")})
        body["specialHours"] = {"specialHourPeriods": out}
    if "services" in data:
        category = current.get("categories", {}).get("primaryCategory", {}).get("name", "")
        if not category:
            raise ValidationError({"services": "Set your business category on Google first."})
        items = [i for i in current.get("serviceItems", []) if "structuredServiceItem" in i]  # Google's list: keep
        for s in data["services"] or []:
            name, price = str(s.get("name", "")).strip(), s.get("price_paise")
            if not name or (price is not None and int(price) < 0):
                raise ValidationError({"services": "Each service needs a name; prices are 0 or more"})
            item = {"freeFormServiceItem": {"category": category, "label": {"displayName": name}}}
            if price is not None:
                item["price"] = {"currencyCode": "INR", "units": str(int(price) // 100), "nanos": int(price) % 100 * 10_000_000}
            items.append(item)
        body["serviceItems"] = items
    return body, ",".join(FIELDS[k] for k in FIELDS if k in data)


def verification(v):
    """Google's VoiceOfMerchantState in the owner's words. A suspension arrives as complyWithGuidelines."""
    if v.get("hasVoiceOfMerchant"):
        return {"state": "verified", "text": "Verified: you control this profile on Google."}
    if "verify" in v:
        return {"state": "verify", "text": "Google wants you to verify this business" + (
            ": a verification is under way." if v["verify"].get("hasPendingVerification") else ". Start it at business.google.com.")}
    if "waitForVoiceOfMerchant" in v:
        return {"state": "wait", "text": "Google is checking this profile. Your edits show once it is done."}
    if "resolveOwnershipConflict" in v:
        return {"state": "conflict", "text": "Someone else controls this profile on Google. Ask for access at business.google.com."}
    if "complyWithGuidelines" in v:
        reason = v["complyWithGuidelines"].get("recommendationReason", "")
        if reason == "BUSINESS_LOCATION_SUSPENDED":
            return {"state": "suspended", "text": "Google suspended this profile. Ask for reinstatement at business.google.com."}
        return {"state": "guidelines", "text": f"Google found a problem with its guidelines ({reason.lower().replace('_', ' ')}). Fix it at business.google.com."}
    return {"state": "unknown", "text": ""}


def booking_link(links):
    """Our own "Book" link (APPOINTMENT, editable); links from booking partners are not ours to change."""
    return next((l for l in links if l.get("placeActionType") == "APPOINTMENT" and l.get("isEditable")), {})


def read(token, name):
    loc = gc.gbp_location(token, name)
    meta = loc.get("metadata", {})
    out = {**plain(loc), "pending_edits": bool(meta.get("hasPendingEdits")), "can_edit_services": meta.get("canModifyServiceList", True),
           "google_updates": None, "errors": []}
    if meta.get("hasGoogleUpdated"):
        g = gc.gbp_google_updated(token, name)
        fields = sorted({FROM_MASK[p.split(".")[0]] for p in g.get("diffMask", "").split(",") if p.split(".")[0] in FROM_MASK})
        theirs = plain(g.get("location", {}))
        out["google_updates"] = {"fields": fields, "google": {f: theirs[f] for f in fields}}
    try:
        out["verification"] = verification(gc.gbp_voice_of_merchant(token, name))
    except gc.GoogleApiError as e:
        out["verification"], out["errors"] = {"state": "unknown", "text": ""}, [*out["errors"], f"Verification: {e}"]
    try:
        out["booking_link"] = booking_link(gc.gbp_action_links(token, name)).get("uri", "")
    except gc.GoogleApiError as e:
        out["booking_link"], out["errors"] = "", [*out["errors"], f"Booking link: {e}"]
    return out


def save(token, name, data):
    """One save from the editor: the profile fields in one locations.patch, the booking link through Place Actions."""
    body, mask = google_body(data, gc.gbp_location(token, name))
    if mask:
        gc.gbp_patch(token, name, body, mask)
    if "booking_link" in data:
        try:
            URLValidator(schemes=["https"])(uri := str(data["booking_link"]).strip())
        except DjangoValidationError as e:
            raise ValidationError({"booking_link": "An https link, like https://yourclinic.in/book"}) from e
        gc.gbp_set_booking_link(token, name, uri, booking_link(gc.gbp_action_links(token, name)).get("name", ""))
    return [k for k in (*FIELDS, "booking_link") if k in data]
