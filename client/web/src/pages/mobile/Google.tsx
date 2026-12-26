// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function Google() {
  return (
    <Mock className="dz" note={false}>
      <div style={{ position: "relative", width: "390px", height: "844px", overflow: "hidden", boxSizing: "border-box", background: "#F6F5F2", color: "#141414" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "18px", padding: "52px 18px 100px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Marketing</span>
              <h1 style={{ margin: "0", fontSize: "28px", fontWeight: "600", letterSpacing: "-0.02em" }}>Google</h1>
            </div>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "6px 12px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12.5px", fontWeight: "600" }}>
              <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#22985D" }} />
              Autopilot on
            </span>
          </div>
          <section style={{ display: "flex", flexDirection: "column", gap: "6px", padding: "18px", borderRadius: "18px", background: "#141414", color: "#FFFFFF" }}>
            <span style={{ fontSize: "13px", color: "#CFCAC2" }}>This month</span>
            <span style={{ fontSize: "24px", fontWeight: "600", lineHeight: "1.25" }}>
              <span style={{ color: "#FF6A52" }}>52 enquiries</span>
              {" from Google"}
            </span>
            <span style={{ fontSize: "13px", color: "#CFCAC2" }}>₹6,400 spent · ₹123 per enquiry</span>
          </section>
          <h2 style={{ margin: "4px 0 0", fontSize: "18px", fontWeight: "600" }}>Needs you · 1</h2>
          <article style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "16px", background: "#FFFFFF", border: "2px solid #141414", borderRadius: "16px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ width: "36px", height: "36px", flex: "none", borderRadius: "50%", background: "#F1EEE9", color: "#4A4641", display: "grid", placeItems: "center", fontSize: "12.2px", fontWeight: "600" }}>RK</span>
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: "14px", fontWeight: "600" }}>Ramesh K · 2-star review</span>
                <span style={{ fontSize: "12.5px", color: "#6E6963" }}>
                  <span style={{ color: "#B7791F", letterSpacing: "1px" }}>★★☆☆☆</span>
                  {" · 1 h ago"}
                </span>
              </div>
            </div>
            <p style={{ margin: "0", fontSize: "14px", lineHeight: "1.5" }}>“Delivery was 3 days late. Nobody informed me.”</p>
            <div style={{ padding: "12px", borderRadius: "10px", background: "#FAF9F7", fontSize: "13.5px", lineHeight: "1.5" }}>
              <strong style={{ fontWeight: "600" }}>Reply:</strong>
              {" Sorry, Ramesh. Mehul will call you today to make it right."}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Change</button>
              <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                Post
              </button>
            </div>
          </article>
          <section style={{ display: "flex", flexDirection: "column", padding: "4px 16px", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "16px" }}>
            <span style={{ padding: "12px 0 4px", fontSize: "14px", fontWeight: "600" }}>Your agent did this week</span>
            <div style={{ display: "flex", gap: "12px", alignItems: "flex-start", padding: "13px 0" }}>
              <span style={{ flex: "none", width: "28px", height: "28px", borderRadius: "50%", background: "#E4F2EA", display: "grid", placeItems: "center" }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </span>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "14.5px", fontWeight: "500" }}>Replied to 12 reviews</span>
              </div>
            </div>
            <div style={{ display: "flex", gap: "12px", alignItems: "flex-start", padding: "13px 0", borderTop: "1px solid #EEEBE6" }}>
              <span style={{ flex: "none", width: "28px", height: "28px", borderRadius: "50%", background: "#E4F2EA", display: "grid", placeItems: "center" }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </span>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "14.5px", fontWeight: "500" }}>Posted 2 updates</span>
              </div>
            </div>
            <div style={{ display: "flex", gap: "12px", alignItems: "flex-start", padding: "13px 0", borderTop: "1px solid #EEEBE6" }}>
              <span style={{ flex: "none", width: "28px", height: "28px", borderRadius: "50%", background: "#E4F2EA", display: "grid", placeItems: "center" }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </span>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "14.5px", fontWeight: "500" }}>Saved ₹1,900 on useless searches</span>
              </div>
            </div>
          </section>
        </div>
        <nav aria-label="App" style={{ position: "absolute", left: "0", right: "0", bottom: "0", display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", padding: "8px 6px 26px", background: "#FFFFFF", borderTop: "1px solid #E7E4DE" }}>
          <a href="#/mobile" style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", minHeight: "48px", justifyContent: "center", textDecoration: "none", color: "#5F5B55", fontSize: "11px" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
            Today
          </a>
          <a href="#/leads" style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", minHeight: "48px", justifyContent: "center", textDecoration: "none", color: "#5F5B55", fontSize: "11px" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="9" cy="8" r="3.5" />
              <path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.4 3.5 5.2" />
            </svg>
            Leads
          </a>
          <a href="#/mobile" style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", minHeight: "48px", justifyContent: "center", textDecoration: "none", color: "#5F5B55", fontSize: "11px" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 5h16v11H9l-5 4z" />
            </svg>
            Inbox
            <span style={{ position: "absolute", top: "2px", left: "calc(50% + 6px)", minWidth: "16px", padding: "1px 4px", borderRadius: "999px", background: "#FF4D31", color: "#141414", fontSize: "10px", fontWeight: "700", textAlign: "center" }}>6</span>
          </a>
          <a href="#/mobile" style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", minHeight: "48px", justifyContent: "center", textDecoration: "none", color: "#5F5B55", fontSize: "11px" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" />
            </svg>
            Alerts
          </a>
          <a href="#/mobile" aria-current="page" style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", minHeight: "48px", justifyContent: "center", textDecoration: "none", color: "#141414", fontSize: "11px", fontWeight: "600" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FF4D31" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="5" y="4" width="14" height="17" rx="2" />
              <path d="M9 4h6v3H9zM9 12h6M9 16h4" />
            </svg>
            More
          </a>
        </nav>
      </div>
    </Mock>
  );
}
