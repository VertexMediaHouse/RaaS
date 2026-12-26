// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function Alerts() {
  return (
    <Mock className="dz" note={false}>
      <div style={{ position: "relative", width: "390px", height: "844px", overflow: "hidden", boxSizing: "border-box", background: "#F6F5F2", color: "#141414" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "18px", padding: "52px 18px 100px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h1 style={{ margin: "0", fontSize: "28px", fontWeight: "600", letterSpacing: "-0.02em" }}>Alerts</h1>
            <button style={{ minHeight: "44px", padding: "0 4px", border: "0", background: "transparent", fontFamily: "inherit", fontSize: "13px", fontWeight: "500", color: "#C2361D", cursor: "pointer" }}>Mark all read</button>
          </div>
          <div role="tablist" aria-label="Alert type" style={{ display: "flex", gap: "8px", overflow: "hidden" }}>
            <button role="tab" aria-selected="true" style={{ minHeight: "36px", padding: "0 14px", border: "0", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", fontWeight: "500", cursor: "pointer" }}>All</button>
            <button role="tab" aria-selected="false" style={{ minHeight: "36px", padding: "0 14px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>Sales</button>
            <button role="tab" aria-selected="false" style={{ minHeight: "36px", padding: "0 14px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>Money</button>
            <button role="tab" aria-selected="false" style={{ minHeight: "36px", padding: "0 14px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>Stock</button>
          </div>
          <section aria-label="Live order" style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "16px", borderRadius: "18px", background: "#141414", color: "#FFFFFF" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", fontWeight: "600", color: "#FF8A73" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#FF4D31", boxShadow: "0 0 0 4px rgba(255,77,49,0.25)" }} />
                LIVE · ORDER #1204
              </span>
              <span style={{ fontSize: "12px", color: "#CFCAC2" }}>Out at 11:05</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
              <span style={{ fontSize: "16px", fontWeight: "600" }}>Kavya Exports · 600 flasks</span>
              <span style={{ fontSize: "13px", color: "#CFCAC2" }}>Tempo GJ01 •• 4421 · driver Kunal</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "6px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <span style={{ height: "4px", borderRadius: "999px", background: "#FF4D31" }} />
                <span style={{ fontSize: "11px", color: "#EDEAE4" }}>Packed</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <span style={{ height: "4px", borderRadius: "999px", background: "#FF4D31" }} />
                <span style={{ fontSize: "11px", color: "#EDEAE4" }}>Invoiced</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <span style={{ height: "4px", borderRadius: "999px", background: "#FF4D31" }} />
                <span style={{ fontSize: "11px", color: "#EDEAE4", fontWeight: "600" }}>On the way</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <span style={{ height: "4px", borderRadius: "999px", background: "#3A3835" }} />
                <span style={{ fontSize: "11px", color: "#A8A39B" }}>Delivered</span>
              </div>
            </div>
          </section>
          <section aria-labelledby="alerts-ma1" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <h2 id="alerts-ma1" style={{ margin: "0", fontSize: "12.5px", fontWeight: "600", color: "#5F5B55", letterSpacing: "0.04em" }}>TODAY</h2>
            <div style={{ display: "flex", flexDirection: "column", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "16px", overflow: "hidden" }}>
              <div style={{ display: "flex", gap: "12px", padding: "14px", borderTop: "1px solid #EEEBE6" }}>
                <span style={{ width: "38px", height: "38px", flex: "none", borderRadius: "10px", background: "#FFE9E4", display: "grid", placeItems: "center" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#C2361D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M13 3L5 14h6l-1 7 8-11h-6z" />
                  </svg>
                </span>
                <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "3px" }}>
                  <span style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "600" }}>Hot lead for you</span>
                    <span style={{ fontSize: "11.5px", color: "#6E6963" }}>2 min</span>
                  </span>
                  <span style={{ fontSize: "13px", lineHeight: "1.4", color: "#4A4641" }}>
                    Hetal Joshi wants 400 bottles by 24 Dec and to finalise today.
                  </span>
                  <span style={{ display: "flex", gap: "8px", paddingTop: "6px" }}>
                    <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Call</button>
                    <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Open chat</button>
                  </span>
                </span>
                <span aria-label="Unread" style={{ width: "8px", height: "8px", marginTop: "6px", flex: "none", borderRadius: "50%", background: "#FF4D31" }} />
              </div>
              <div style={{ display: "flex", gap: "12px", padding: "14px", borderTop: "1px solid #EEEBE6" }}>
                <span style={{ width: "38px", height: "38px", flex: "none", borderRadius: "10px", background: "#FFE9E4", display: "grid", placeItems: "center" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#C2361D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M7 4h10M7 8.5h10M7 4c4.5 0 6.5 1.6 6.5 4.5S11.5 13 7 13l7 7" />
                  </svg>
                </span>
                <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "3px" }}>
                  <span style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "600" }}>Payment overdue</span>
                    <span style={{ fontSize: "11.5px", color: "#6E6963" }}>9:00 AM</span>
                  </span>
                  <span style={{ fontSize: "13px", lineHeight: "1.4", color: "#4A4641" }}>₹1,85,000 from Shah Retail is 21 days late.</span>
                  <span style={{ display: "flex", gap: "8px", paddingTop: "6px" }}>
                    <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Send reminder</button>
                  </span>
                </span>
              </div>
              <div style={{ display: "flex", gap: "12px", padding: "14px", borderTop: "1px solid #EEEBE6" }}>
                <span style={{ width: "38px", height: "38px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 8l8-4 8 4v8l-8 4-8-4z" />
                    <path d="M4 8l8 4 8-4M12 12v8" />
                  </svg>
                </span>
                <span style={{ flex: "1", display: "flex", flexDirection: "column", gap: "3px" }}>
                  <span style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "600" }}>Running low</span>
                    <span style={{ fontSize: "11.5px", color: "#6E6963" }}>8:30 AM</span>
                  </span>
                  <span style={{ fontSize: "13px", lineHeight: "1.4", color: "#4A4641" }}>Steel bottle 750 ml: 40 left, about 2 days of sales.</span>
                  <span style={{ display: "flex", gap: "8px", paddingTop: "6px" }}>
                    <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Approve PO</button>
                  </span>
                </span>
                <span aria-label="Unread" style={{ width: "8px", height: "8px", marginTop: "6px", flex: "none", borderRadius: "50%", background: "#FF4D31" }} />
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
          <a href="#/mobile" aria-current="page" style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", minHeight: "48px", justifyContent: "center", textDecoration: "none", color: "#141414", fontSize: "11px", fontWeight: "600" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FF4D31" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" />
            </svg>
            Alerts
          </a>
          <a href="#/mobile" style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", minHeight: "48px", justifyContent: "center", textDecoration: "none", color: "#5F5B55", fontSize: "11px" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
