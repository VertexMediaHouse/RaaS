// From docs/designs (scripts/design2tsx.py), wired to /api/marketing and /api/sites by hand. Not regenerated.
import { useState } from 'react';
import { type MarketingSummary, api, useApi, useList } from '../../api';
import { shortDate, time } from '../../format';
import { ErrorNote } from '../../ui';

type Post = { id: string; body: string; scheduled_at: string | null; status: 'draft' | 'scheduled' | 'published' | 'failed'; ai_generated: boolean };
const STATUS: Record<Post['status'], [string, string, string]> = {
  draft: ['Needs approval', '#FFE3DC', '#A42C16'], scheduled: ['Scheduled', '#E2EEF8', '#1F5785'],
  published: ['Published', '#E4F2EA', '#1B6B43'], failed: ['Failed', '#EFEDEA', '#4A4641'],
};

export default function Social() {
  const [monday] = useState(() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; });
  const days = Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const posts = useList<Post>(`/marketing/posts?from=${iso(days[0])}&to=${iso(days[6])}&limit=200`);
  const summary = useApi<MarketingSummary>('/marketing/summary').data;
  const [error, setError] = useState<string>();
  const drafts = posts.data?.filter((p) => p.status === 'draft') ?? [];
  const count = (s: string) => (summary ? summary.social.posts[s] ?? 0 : '—');
  const dmLeads = summary ? (summary.leads.by_channel.instagram ?? 0) + (summary.leads.by_channel.facebook ?? 0) : '—';
  const approveAll = async () => {
    try { await Promise.all(drafts.map((p) => api(`/marketing/posts/${p.id}`, { method: 'PATCH', body: { status: 'scheduled' } }))); setError(undefined); }
    catch (e) { setError((e as Error).message); }
    posts.reload();
  };
  const today = iso(new Date());
  return (
    <div className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Marketing</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Social media</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Instagram and Facebook. Your marketing agent plans and creates posts; nothing goes live without your approval.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
              </svg>
              Brand settings
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Create post
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", gap: "16px", alignItems: "start" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Published</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>{count("published")}</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>this month</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Scheduled</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>{count("scheduled")}</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>this month</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Needs approval</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>{count("draft")}</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>nothing goes live without you</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>DMs turned into leads</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>{dmLeads}</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>sent to the inbox</span>
            </div>
          </div>
          <section aria-labelledby="social-h11" style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
              <h2 id="social-h11" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Content calendar · {shortDate(iso(days[0]))} to {shortDate(iso(days[6]))}</h2>
              {drafts.length > 0 && (
                <button onClick={approveAll} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Approve all {drafts.length}</button>
              )}
            </div>
            {(error ?? posts.error) && <ErrorNote message={(error ?? posts.error)!} />}
            <div style={{ overflowX: "auto" }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(150px, 1fr))", gap: "10px", minWidth: "1080px" }}>
                {days.map((d) => {
                  const mine = posts.data?.filter((p) => p.scheduled_at && iso(new Date(p.scheduled_at)) === iso(d)) ?? [];
                  const isToday = iso(d) === today;
                  return (
                    <div key={iso(d)} style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "10px", borderRadius: "12px", background: isToday ? "#FFF1ED" : "#EFEDE8", minWidth: "0" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "0 2px" }}>
                        <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>{d.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
                        <span style={{ fontSize: "18px", fontWeight: "600", color: isToday ? "#C2361D" : undefined }}>{d.getDate()}</span>
                      </div>
                      {mine.map((p) => (
                        <div key={p.id} style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "10px", borderRadius: "10px", background: "#FFFFFF", border: "1px solid #E7E4DE" }}>
                          <span style={{ fontSize: "11.5px", color: "#6E6963" }}>{time(p.scheduled_at!)}</span>
                          <span style={{ fontSize: "12.5px", fontWeight: "500", lineHeight: "1.35" }}>{p.body}</span>
                          <span style={{ display: "inline-block", alignSelf: "flex-start", padding: "3px 9px", borderRadius: "999px", background: STATUS[p.status][1], color: STATUS[p.status][2], fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>{STATUS[p.status][0]}</span>
                        </div>
                      ))}
                      {mine.length === 0 && <div style={{ padding: "14px 10px", border: "1px dashed #D9D4CC", borderRadius: "10px", textAlign: "center", fontSize: "12px", color: "#6E6963" }}>No post planned</div>}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
