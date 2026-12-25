# Google: run Ads and Business Profile from RaaS (2026-12-24)

Source: two reviews pasted by the owner ("what it takes to never open Google Ads Manager or Business Profile Manager").
Every Google call below was checked against Google's docs on 2026-12-24; links go in DECISIONS.

Google is the one channel that is live (DECISIONS 2026-12-24: Google live data). These slices write to the owner's real
Ads account and real public profile, so: tests mock HTTP, nothing here was run against the live account, and every
button that spends money or changes the public profile says so and asks first.

## Slices, in order (tests and docs after each)

Done: 1, 2 (identity verification deadlines moved to 7), 3, 4, 5 (post photos wait for file storage), 6 (never for clinics), 7 (identity verification: a link, no REST path documented), 8 (off until `GOOGLE_SEND_CONVERSIONS=1`). All done.

1. **Ads go live on Google.** An ad gets a landing page (`final_url`, prefilled from the profile's website) with UTM
   tags. Start on a Google ad, once an Ads account is picked, creates it on Google in one `googleAds:mutate`: budget
   (monthly / 30.4 a day), Search campaign with Maximize conversions, a radius around the business address, ad group,
   responsive search ad, phrase-match keywords. Pause, start again and a new budget change it on Google. Instagram
   stays demo. Google's error is shown as Google said it.
2. **Sync, alerts and a hard cap.** Job `marketing.google_sync`, at most hourly: daily numbers into `AdMetric`; ad
   approval and disapproval reasons; month spend at or over the RaaS monthly cap pauses the campaigns RaaS made and
   tells the owner; new Google reviews into `Review` (1 to 3 stars tell the owner); identity verification deadlines.
   Every change RaaS makes is a timeline event saying who (a person, or autopilot); Google's own change history is
   shown next to it.
3. **Ad controls.** On the Ads panel: keywords (add, pause, match type), blocked searches (negative keywords), the
   searches that showed the ad with "Block this search", bidding (Maximize conversions, Target CPA, Manual CPC), days
   and hours to run, ad strength and policy findings, a 7/30/90-day trend.
4. **Profile editor.** On the Google page: phone, website, description, opening hours, holiday hours, services with
   prices; a location switcher; Google's verification state; edits Google made to the profile, to keep or undo; the
   booking link on the profile (Place Actions, APPOINTMENT).
5. **Posts and photos to Google.** Approved Social posts with a Google target are published as Google posts. Photos
   from a public link (no file storage yet): add, list, delete.
6. **Review requests.** "Ask for a review" queues the review link on WhatsApp (demo send, as all WhatsApp). With the
   reviews autopilot on, it is queued when a booking is completed.
7. **Setup health and assets.** Billing set up or not, advertiser verification with Google's link, profile
   verification. Call asset from the business phone; location asset linking the Business Profile.
8. **Bookings back to Google.** A completed booking from a contact whose website form carried a `gclid` is sent to
   Google with the Data Manager API (the Ads API upload is closed to new users since 2026-06-15). Off until
   `GOOGLE_SEND_CONVERSIONS` is set, because it adds a sensitive OAuth scope.

## Not doing

- Q&A: Google discontinued the Q&A API on 2025-11-03. Chat from the profile: Business Messages is gone.
- Products tab: no Business Profile API for products was found (to verify).
- Making a new Ads account: `CreateCustomerClient` must come from a RaaS manager account that has spent over $1,000.
  Until RaaS has one, the owner makes the account at ads.google.com once.
- Adding a card, GST invoices: the API only links an existing Google payments profile; invoices are for monthly
  invoicing accounts only. The page links to Google for these.
- Customer Match, Performance Max (images, logos, video), lead form assets, WhatsApp message assets: eligibility or
  allowlist rules, or file storage, or docs not found. To verify.
- Google API access: Explorer access (2,880 operations a day) or Basic/Standard is applied for by the owner in Cloud
  Console. Ad creation needs the "permissible use" for it.
