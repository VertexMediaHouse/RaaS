# Marketing: finish every screen (2026-12-24)

Source: an audit of the Marketing module (broken flows, backend features with no screen, ideas). The owner asked for all
of it. Outside channels stay demo: nothing is sent to WhatsApp, Meta, Google Ads, Gmail, Outlook, SMS or a voice provider
until each API is verified in docs/DECISIONS.md. Buttons that would send say "Demo: nothing was sent".

## Slices, in order (tests and docs after each)

Status: all 8 done on 2026-12-24. Tests: client/web/src/pages/marketing.test.tsx, server/tests/test_marketing.py,
test_clinic_mobile.py, test_sites.py.

1. **Inbox triage.** PATCH `/marketing/conversations/:id` also takes `status` (open/closed) and `assignee_user_id`
   (an active member, or null). Inbox: urgent and staff badges, tabs All / Unread / Needs you / Closed, pause or resume
   the AI, assign to a teammate, close or reopen, the real channel in the thread header.
2. **Overview.** Campaigns carry `channel`; Edit and New campaign go to that channel's screen. Discard a draft
   (status cancelled). Summary gains `revenue_paise` by channel: money received (`accounting.payment_received`), credited
   to the channel the contact came from. ROI = revenue / spend.
3. **WhatsApp.** Real numbers (summary, conversations, campaigns, channel account). Bulk message: audience = everyone who
   agreed, or a segment; counts from the consent ledger; saves a draft campaign; Approve and send calls `send`.
   `send` applies the segment filter. Autopilot switches and "Give to" save on the chat agent.
4. **Social, Email, AI calls.** Social: create, edit, reschedule, reject posts; week arrows; post metrics; Brand
   settings goes to AI training. Email: new sequence, steps add/remove, pause/resume, pick a row; Outlook is "to verify".
   AI calls: outcome filter, Train agent (edit the voice agent), Call a list (demo).
5. **Ads, Templates, Audience.** Desktop Ads page on `/marketing/ad-campaigns` (draft, approve, start, pause, stats).
   Templates page (WhatsApp and SMS, DLT id, submit = pending, demo). Audience page: segments and the consent ledger.
6. **Website.** Editor and domain save to the landing page's `content` (`sections`, `domain`). Forms: add, remove,
   reorder fields. The site page reads the domain and sections, not sample text.
7. **AI training, languages.** One page for the chat agent: tone, language, knowledge, instructions, handover words.
   `handover_for` uses the agent's words when set, else the defaults. Language toggles set the business's preferred
   customer language (`tenant.languages[0]`).
8. **Left as they are, written down.** Call recordings need file storage (Supabase Storage not wired). SMS and LinkedIn
   get no pages of their own: SMS is a channel in bulk messages and templates (DLT), LinkedIn a target in Social, both
   only when such a channel account exists.

## Not doing

- No new tables. Segments, templates, consents, agents, posts, sequences and pages already exist.
- No AI text generation: the owner writes, or picks a template. The "agent writes it" copy goes.
