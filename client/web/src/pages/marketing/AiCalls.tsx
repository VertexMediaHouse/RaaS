// From docs/designs (scripts/design2tsx.py), wired to /api/marketing and /api/sites by hand. Not regenerated.
import { useState } from 'react';
import { type MarketingSummary, useApi, useList } from '../../api';
import { when } from '../../format';
import { ErrorNote } from '../../ui';

type Call = {
  id: string; contact_name: string; contact_phone: string; direction: 'in' | 'out'; status: string; duration_s: number;
  outcome: string; summary: string; transcript: string; started_at: string | null; created_at: string;
};
type Agent = { id: string; name: string; tone: string; language: string; enabled: boolean; instructions: string };
const OUTCOME: Record<string, string> = { meeting_booked: 'Meeting booked', call_back: 'Call back', new_lead: 'New lead created', no_answer: 'No answer' };
const OUTCOME_TONE: Record<string, [string, string]> = { meeting_booked: ['#FFE3DC', '#A42C16'], call_back: ['#E2EEF8', '#1F5785'], new_lead: ['#E4F2EA', '#1B6B43'] };
const LANG: Record<string, string> = { hi: 'Hindi', en: 'English', gu: 'Gujarati' };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function AiCalls() {
  const summary = useApi<MarketingSummary>('/marketing/summary').data?.calls;
  const calls = useList<Call>('/marketing/calls?limit=50');
  const agent = useList<Agent>('/marketing/agents?kind=voice').data?.[0];
  const [picked, setPicked] = useState<string>();
  const c0 = calls.data?.find((c) => c.id === picked) ?? calls.data?.[0];
  const n = (v?: number) => (v == null ? '—' : v.toLocaleString('en-IN'));
  const total = summary ? summary.made + summary.received : 0;
  return (
    <div className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Marketing</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>AI calls</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Your calling agent rings new leads within 5 minutes, follows up old ones and reminds clients about payments.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z" />
              </svg>
              Call a list
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
              </svg>
              Train agent
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", gap: "16px", alignItems: "start" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Calls made</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>{n(summary?.made)}</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>this month</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Connected</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>{summary && total ? `${Math.round((100 * summary.connected) / total)}%` : "—"}</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>{n(summary?.connected)} calls answered</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Meetings booked</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>{n(summary?.meetings)}</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>{summary && total ? `${Math.round((100 * summary.meetings) / total)}% of calls` : "—"}</span>
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Minutes used</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>{n(summary?.minutes)}</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>billed to your voice account</span>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 380px", gap: "16px", alignItems: "start" }}>
            <section aria-labelledby="aicalls-h17" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
                <h2 id="aicalls-h17" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Call log</h2>
                <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>
                  <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
                    <span style={{ color: "#6E6963" }}>Outcome</span>
                    {" All"}
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </button>
                </div>
              </div>
              {calls.error && <div style={{ padding: "0 22px 18px" }}><ErrorNote message={calls.error} /></div>}
              {calls.data?.length === 0 && <div style={{ padding: "0 22px 18px", fontSize: "13px", color: "#5F5B55" }}>No calls yet.</div>}
              <div style={{ overflowX: "auto" }}>
                <table className="t" style={{ minWidth: "760px" }}>
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: "20%" }}>Lead</th>
                      <th scope="col" style={{ width: "12%" }}>Call</th>
                      <th scope="col" style={{ width: "10%", textAlign: "right" }}>Duration</th>
                      <th scope="col" style={{ width: "22%" }}>Outcome</th>
                      <th scope="col" style={{ width: "11%" }}>Language</th>
                      <th scope="col" style={{ width: "13%" }}>When</th>
                      <th scope="col" style={{ width: "12%", textAlign: "right" }} />
                    </tr>
                  </thead>
                  <tbody>
                    {calls.data?.map((c) => (
                      <tr key={c.id} onClick={() => setPicked(c.id)} style={{ cursor: "pointer", background: c.id === c0?.id ? "#FAF9F7" : undefined }}>
                        <th scope="row" style={{ fontWeight: "500" }}>
                          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                            <span>{c.contact_name || c.contact_phone}</span>
                            <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>{c.contact_phone}</span>
                          </div>
                        </th>
                        <td>{c.direction === 'in' ? 'Inbound' : 'Outbound'}</td>
                        <td style={{ textAlign: "right" }}>{mmss(c.duration_s)}</td>
                        <td><span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: OUTCOME_TONE[c.outcome]?.[0] ?? "#EFEDEA", color: OUTCOME_TONE[c.outcome]?.[1] ?? "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>{OUTCOME[c.outcome] ?? (c.outcome || c.status)}</span></td>
                        <td>{c.status === 'completed' ? (LANG[agent?.language ?? ''] ?? '—') : '—'}</td>
                        <td>{when(c.started_at ?? c.created_at)}</td>
                        <td style={{ textAlign: "right" }} />
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              {c0 && (
              <section aria-labelledby="aicalls-h18" style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                  <h2 id="aicalls-h18" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>{c0.contact_name || c0.contact_phone} · {mmss(c0.duration_s)}</h2>
                  <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: OUTCOME_TONE[c0.outcome]?.[0] ?? "#EFEDEA", color: OUTCOME_TONE[c0.outcome]?.[1] ?? "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>{OUTCOME[c0.outcome] ?? (c0.outcome || c0.status)}</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {c0.transcript && <p style={{ margin: "0", fontSize: "13px", lineHeight: "1.5", whiteSpace: "pre-line" }}>{c0.transcript}</p>}
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px", padding: "12px 14px", borderRadius: "10px", border: "1px solid #EEEBE6" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: "600" }}>
                      <svg width="12" height="12" viewBox="0 0 28 28" aria-hidden="true">
                        <path d="M9 6l10 8-10 8" fill="none" stroke="#FF4D31" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      Summary
                    </span>
                    <span style={{ fontSize: "13px", lineHeight: "1.5", color: "#2E2C29" }}>{c0.summary || 'No summary for this call.'}</span>
                  </div>
                </div>
              </section>
              )}
              <section aria-labelledby="aicalls-h19" style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                  <h2 id="aicalls-h19" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>{agent ? `Agent: ${agent.name}` : 'No calling agent yet'}</h2>
                </div>
                {agent && (
                <dl style={{ margin: "0", display: "grid", gridTemplateColumns: "auto 1fr", gap: "10px 14px", fontSize: "13px" }}>
                  <dt style={{ color: "#5F5B55" }}>Tone</dt>
                  <dd style={{ margin: "0" }}>{agent.tone || '—'}</dd>
                  <dt style={{ color: "#5F5B55" }}>Language</dt>
                  <dd style={{ margin: "0" }}>{LANG[agent.language] ?? agent.language}</dd>
                  <dt style={{ color: "#5F5B55" }}>Status</dt>
                  <dd style={{ margin: "0" }}>{agent.enabled ? 'On' : 'Off: calls start once the voice provider is verified'}</dd>
                  <dt style={{ color: "#5F5B55" }}>Script</dt>
                  <dd style={{ margin: "0" }}>{agent.instructions || '—'}</dd>
                </dl>
                )}
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
