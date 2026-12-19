// From docs/designs (scripts/design2tsx.py), wired to /api/marketing and /api/sites by hand. Not regenerated.
import type { ReactNode } from 'react';
import { type ChannelAccount, type MarketingSummary, useApi, useList } from '../../api';
import { ErrorNote } from '../../ui';

type Sequence = {
  id: string; name: string; trigger: string; is_active: boolean; enrolled: number; active: number; stopped: number;
  steps: { id: string; position: number; delay_minutes: number; subject: string; body: string; stop_on_reply: boolean }[];
};
const TRIGGER: Record<string, string> = { 'crm.lead_created': 'Starts when a lead comes in', 'crm.quote_sent': 'Starts when a quote is sent' };

const Pill = ({ on, children }: { on: boolean; children: ReactNode }) => (
  <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: on ? "#E4F2EA" : "#EFEDEA", color: on ? "#1B6B43" : "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>{children}</span>
);

export default function Email() {
  const summary = useApi<MarketingSummary>('/marketing/summary');
  const mailbox = useList<ChannelAccount>('/marketing/channel-accounts?channel=email').data?.[0];
  const sequences = useList<Sequence>('/marketing/sequences');
  const e = summary.data?.email;
  const pct = (v?: number | null) => (v == null ? '—' : `${v}%`);
  const shown = sequences.data?.[0];
  return (
    <div className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Marketing</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Email</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Follow-up emails from your own Gmail or Outlook. Replies stop the sequence and land in the lead's timeline.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              New sequence
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "14px", padding: "14px 18px", borderRadius: "12px", background: "#FFFFFF", border: "1px solid #E7E4DE" }}>
            <span style={{ width: "36px", height: "36px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="M3.5 6.5l8.5 6.5 8.5-6.5" />
              </svg>
            </span>
            <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "14px", fontWeight: "500" }}>{mailbox?.display_name ?? "No mailbox connected"}</span>
              <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>
                Emails go from your own mailbox. Sending turns on once the Gmail and Outlook APIs are verified.
              </span>
            </div>
            {mailbox && <Pill on={mailbox.status === 'active'}>{mailbox.status === 'active' ? 'Connected' : 'Not connected'}</Pill>}
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Add Outlook mailbox</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", gap: "16px", alignItems: "start" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Emails sent</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>{e ? e.sent.toLocaleString("en-IN") : "—"}</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>this month</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Open rate</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>{pct(e?.open_rate)}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Reply rate</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>{pct(e?.reply_rate)}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Sequences running</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>{sequences.data ? sequences.data.filter((q) => q.is_active).length : "—"}</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>of {sequences.data?.length ?? "—"}</span>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 360px", gap: "16px", alignItems: "start" }}>
            <section aria-labelledby="email-h16" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
                <h2 id="email-h16" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Sequences</h2>
              </div>
              {sequences.error && <div style={{ padding: "0 22px 18px" }}><ErrorNote message={sequences.error} /></div>}
              {sequences.data?.length === 0 && <div style={{ padding: "0 22px 18px", fontSize: "13px", color: "#5F5B55" }}>No sequences yet.</div>}
              {!!sequences.data?.length && (
              <div style={{ overflowX: "auto" }}>
                <table className="t" style={{ minWidth: "560px" }}>
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: "34%" }}>Sequence</th>
                      <th scope="col" style={{ width: "11%", textAlign: "right" }}>Steps</th>
                      <th scope="col" style={{ width: "13%", textAlign: "right" }}>Enrolled</th>
                      <th scope="col" style={{ width: "11%", textAlign: "right" }}>Active</th>
                      <th scope="col" style={{ width: "13%", textAlign: "right" }}>Stopped</th>
                      <th scope="col" style={{ width: "12%" }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sequences.data.map((q) => (
                      <tr key={q.id}>
                        <th scope="row" style={{ fontWeight: "500" }}>
                          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                            <span>{q.name}</span>
                            <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>{TRIGGER[q.trigger] ?? (q.trigger ? `Starts on ${q.trigger}` : 'Started by hand')}</span>
                          </div>
                        </th>
                        <td style={{ textAlign: "right" }}>{q.steps.length}</td>
                        <td style={{ textAlign: "right" }}>{q.enrolled}</td>
                        <td style={{ textAlign: "right" }}>{q.active}</td>
                        <td style={{ textAlign: "right" }}>{q.stopped}</td>
                        <td><Pill on={q.is_active}>{q.is_active ? 'Running' : 'Paused'}</Pill></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              )}
            </section>
            {shown && (
            <section aria-labelledby="email-h15" style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <h2 id="email-h15" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>{shown.name}</h2>
                <Pill on={shown.is_active}>{shown.is_active ? 'Running' : 'Paused'}</Pill>
              </div>
              {shown.steps.map((st, i) => (
                <div key={st.id} style={{ display: "flex", gap: "14px" }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                    <span style={{ width: "28px", height: "28px", borderRadius: "50%", background: i ? "#F1EEE9" : "#141414", color: i ? "#141414" : "#FFFFFF", display: "grid", placeItems: "center", fontSize: "12px", fontWeight: "600" }}>{st.position}</span>
                    {i < shown.steps.length - 1 && <span style={{ flex: "1", width: "1px", background: "#E2DED7", minHeight: "28px" }} />}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "3px", paddingBottom: "16px" }}>
                    <span style={{ fontSize: "12px", color: "#6E6963" }}>Day {Math.floor(st.delay_minutes / 1440)}</span>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>{st.subject || st.body}</span>
                    {st.stop_on_reply && <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Stops when they reply</span>}
                  </div>
                </div>
              ))}
            </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
