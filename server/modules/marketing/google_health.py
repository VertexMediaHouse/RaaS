"""Is the Google setup ready for ads to run: billing, the profile's verification; and the two assets RaaS adds to ads (call:
the business phone; location: the Business Profile address). Advertiser identity verification is a link to Google only: its
REST path is not documented (to verify). Docs: docs/DECISIONS.md, "Google: run Ads and Business Profile from RaaS"."""

import re

from rest_framework.exceptions import ValidationError

from . import google_client as gc
from . import google_profile

INDIA_PHONE = re.compile(r"^\+91(\d{10})$")


def read(ads, gbp):
    """ads: (token, cid, login) or None; gbp: (token, location) or None. Each part is read alone: one failing hides no other."""
    out = {"billing": "", "verification": None, "call": None, "location": None, "errors": []}
    if ads:
        token, cid, login = ads
        try:
            found = {r["billingSetup"]["status"] for r in gc.query_ads_gaql(token, cid, "SELECT billing_setup.status FROM billing_setup", login)}
            out["billing"] = "ready" if "APPROVED" in found else "pending" if "PENDING" in found else "missing"
        except gc.GoogleApiError as e:
            out["errors"].append(f"Billing: {e}")
        try:
            calls = gc.query_ads_gaql(token, cid, """SELECT asset.call_asset.phone_number FROM customer_asset
                WHERE customer_asset.field_type = 'CALL' AND customer_asset.status = 'ENABLED'""", login)
            out["call"] = calls[0]["asset"]["callAsset"]["phoneNumber"] if calls else ""
            out["location"] = bool(gc.query_ads_gaql(token, cid, """SELECT asset_set.resource_name FROM asset_set
                WHERE asset_set.type = 'LOCATION_SYNC' AND asset_set.status = 'ENABLED'""", login))
        except gc.GoogleApiError as e:
            out["errors"].append(f"Ad extras: {e}")
    if gbp:
        try:
            out["verification"] = google_profile.verification(gc.gbp_voice_of_merchant(*gbp))
        except gc.GoogleApiError as e:
            out["errors"].append(f"Profile verification: {e}")
    return out


def call_operations(cid, phone):
    """A call asset with the business phone, used by every ad of the account."""
    if not (m := INDIA_PHONE.match(str(phone).replace(" ", ""))):
        raise ValidationError({"phone": "An Indian number: +91 and 10 digits."})
    asset = f"customers/{cid}/assets/-1"
    return [{"assetOperation": {"create": {"resourceName": asset, "callAsset": {"countryCode": "IN", "phoneNumber": m[1]}}}},
            {"customerAssetOperation": {"create": {"asset": asset, "fieldType": "CALL"}}}]


def listing_id(location):
    """locations/123 to the int64 Google Ads wants (Business Profile ids are uint64)."""
    i = int(location.split("/")[-1])
    return str(i - 2**64 if i >= 2**63 else i)


def add_location(ads, gbp_token, location, email, title):
    """A location sync asset set from this one Business Profile location, linked to the account. Google allows one."""
    token, cid, login = ads
    res = gc.ads_mutate(token, cid, [{"assetSetOperation": {"create": {
        "resourceName": f"customers/{cid}/assetSets/-1", "name": f"Business Profile: {title}"[:128], "type": "LOCATION_SYNC",
        "locationSet": {"locationOwnershipType": "BUSINESS_OWNER", "businessProfileLocationSet": {
            "httpAuthorizationToken": gbp_token, "emailAddress": email, "listingIdFilters": [listing_id(location)]}}}}}], login)
    asset_set = res[0]["assetSetResult"]["resourceName"]
    gc.ads_customer_asset_set(token, cid, asset_set, login)
