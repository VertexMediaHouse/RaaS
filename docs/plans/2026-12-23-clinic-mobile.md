# Clinic app on the phone (owner's design: "RaaS dashboard designs - Clinic app (mobile).pdf", 26 screens)

## Decision
Built as a phone-sized web app inside `client/web` at `#/m/...`, not Expo. It reuses sign-in, the API layer and the clinic
logic (`pages/clinic/clinic.ts`, `parts.tsx`), runs on any phone browser today and is tested with the web suite.
Expo stays deferred until something needs the native app (push, offline, camera).

## Screens (bottom tabs: Home, Today, Bookings, Patients, More)
Home · Ask RaaS · Today · Bill · Bookings · Patients · Patient · Leads · Add walk-in or call · Chat (lead and urgent) ·
Marketing · New ad (Google: ask, create, approve, budget, sent) · Ad live · Instagram setup and ad · Follow-ups · More · Clinic setup.

## Backend added
- marketing.Conversation: `urgent_at`, `handover_reason`. Inbound messages with urgent words (swelling, bleeding, ...) set
  urgent and stop the AI; price, medical or complaint words hand over to staff. PATCH `conversations/<id>` `{ai_enabled}`
  hands the chat back to the AI.
- marketing.AdCampaign: drafts made in RaaS (`goal`, `radius_km`, `monthly_budget_paise`, `spec`, `approved_at/by`).
  `POST marketing/ad-campaigns` (draft), `ad-campaigns/<id>/approve|start|pause`, `GET ad-campaigns/<id>/stats`. The draft is rule-based (health ad
  rules: no "best", "guaranteed", "free", medicine names). Sending to Google Ads or Meta is not built: start says
  "demo: nothing was sent" until the APIs are verified (docs/DECISIONS.md).
- marketing campaigns: `POST campaigns/<id>/send` writes recipients only for patients whose latest WhatsApp answer is
  yes; the rest are skipped. Nothing leaves RaaS (WhatsApp sending is to verify).
- Follow-up switches are marketing sequences (`clinic.visit_reminder`, `clinic.payment_reminder`, `clinic.checkup_due`).

## Not built (say so on screen)
Real ad publishing, AI-written ad text and images, AI chat replies, file storage for reports (metadata only),
full erasure of patient data (archive only; DPDP rules to verify), SMS (DLT).
