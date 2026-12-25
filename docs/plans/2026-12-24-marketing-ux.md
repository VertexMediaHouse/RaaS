# Marketing: UX pass (2026-12-24)

Source: a UX review of the finished Marketing screens, pasted by the owner. Each point was checked against the code first.
Outside channels stay demo, as in docs/plans/2026-12-24-marketing-complete.md.

Status: all 6 done on 2026-12-24.

## Slices, in order (tests and docs after each)

1. **Sidebar.** Badges come from the server, not fixed numbers: Marketing = everything waiting for approval, WhatsApp =
   chats that need a person, Google = reviews without a reply. The other fixed badges (Leads, CA review, Stock) go: they
   were sample numbers. Templates gets its own item. The clinic sidebar gains Ads, AI calls, AI training, Audience and
   Templates. Summary gains `needs_you` and `waiting_approval.ads`.
2. **Approvals.** Overview cards show the first lines of the message and how many agreed to get it. Ad drafts join the
   queue and open on the Ads page. Discard (campaign), Reject (post) and Delete (template, list) ask first. Google and
   Ads link to each other.
3. **Inbox.** Channel filter. A template picker in the reply box puts an approved template's words in the box.
4. **Social, Email, AI calls, AI training.** These three screens move to PageHeader and Tailwind like the rest. Social:
   Today button; an empty day opens Create post on that day. Email: edit a step's day, subject and words. AI calls:
   search the call log. The calling agent is trained on the AI training page (tabs: WhatsApp chat, Voice calls).
5. **Templates.** Insert buttons for the placeholders ({{1}} Name and so on) and a live message preview.
6. **Demo strip.** One `DemoStrip` at the top of each channel screen: what is not sent yet, and a link to Integrations
   when no account of that channel is connected. It replaces the scattered footer notes where they said the same thing.

## Not doing

- Image upload for posts, attachments in the inbox, and the call recording player: `core.File` holds metadata only;
  Supabase Storage is not wired (see DECISIONS 2026-12-23, 2026-12-24).
- Undo toasts: a native `confirm()` before the destructive actions is enough for now.
- Email "Add Outlook mailbox" already goes to Integrations; steps could already be removed.
