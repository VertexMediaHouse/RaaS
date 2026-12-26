// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function Today() {
  return (
    <Mock className="dz" note={false}>
      <div style={{ position: "relative", width: "390px", height: "844px", overflow: "hidden", boxSizing: "border-box", background: "#F6F5F2", color: "#141414" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "18px", padding: "52px 18px 100px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Wednesday, 16 Dec</span>
              <h1 style={{ margin: "0", fontSize: "26px", fontWeight: "600", letterSpacing: "-0.02em" }}>Good morning, Rakesh</h1>
            </div>
            <button aria-label="Account" style={{ width: "44px", height: "44px", border: "0", borderRadius: "50%", background: "#EDE6DC", color: "#5A4A36", fontFamily: "inherit", fontSize: "14px", fontWeight: "600", cursor: "pointer" }}>RP</button>
          </div>
          <section aria-label="Yesterday's results" style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "18px", borderRadius: "18px", background: "#141414", color: "#FFFFFF" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#CFCAC2" }}>
                <svg width="16" height="16" viewBox="0 0 28 28" aria-hidden="true">
                  <path d="M9 6l10 8-10 8" fill="none" stroke="#FF4D31" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Yesterday, RaaS did this
              </span>
              <a href="#/monthly-report" style={{ fontSize: "12.5px", color: "#FF8A73", textDecoration: "none" }}>Report</a>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "28px", fontWeight: "600" }}>19</span>
                <span style={{ fontSize: "12px", color: "#CFCAC2" }}>new leads</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "28px", fontWeight: "600" }}>
                  ₹2.4
                  <span style={{ fontSize: "15px", fontWeight: "500", color: "#CFCAC2" }}>{" L"}</span>
                </span>
                <span style={{ fontSize: "12px", color: "#CFCAC2" }}>collected</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "28px", fontWeight: "600", color: "#FF6A52" }}>3</span>
                <span style={{ fontSize: "12px", color: "#CFCAC2" }}>meetings booked</span>
              </div>
            </div>
          </section>
          <section aria-labelledby="today-mh1" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <h2 id="today-mh1" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Approve</h2>
              <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>3 of 7</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "16px", padding: "0 14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "12px 0" }}>
                <span style={{ flex: "none", display: "flex" }}>
                  <span style={{ width: "38px", height: "38px", flex: "none", borderRadius: "10px", background: "#FFE9E4", display: "grid", placeItems: "center" }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#C2361D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M6 3h8l4 4v14H6z" />
                      <path d="M14 3v4h4M9 12h6M9 16h6" />
                    </svg>
                  </span>
                </span>
                <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "500" }}>Quote ₹1,46,000</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Joshi Gifts · 4% below usual</span>
                </div>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Approve</button>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "12px 0", borderTop: "1px solid #EEEBE6" }}>
                <span style={{ flex: "none", display: "flex" }}>
                  <span style={{ width: "38px", height: "38px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 8l8-4 8 4v8l-8 4-8-4z" />
                      <path d="M4 8l8 4 8-4M12 12v8" />
                    </svg>
                  </span>
                </span>
                <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "500" }}>Purchase ₹1,86,000</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Steelcraft · 600 bottles</span>
                </div>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Approve</button>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "12px 0", borderTop: "1px solid #EEEBE6" }}>
                <span style={{ flex: "none", display: "flex" }}>
                  <span style={{ width: "38px", height: "38px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 5h16v11H9l-5 4z" />
                    </svg>
                  </span>
                </span>
                <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "500" }}>Christmas broadcast</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>1,240 buyers · Sat 10 AM</span>
                </div>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Review</button>
              </div>
            </div>
          </section>
          <section aria-labelledby="today-mh2" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <h2 id="today-mh2" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Today</h2>
              <a href="#/meetings" style={{ fontSize: "12.5px", textDecoration: "none" }}>Calendar</a>
            </div>
            <div style={{ display: "flex", flexDirection: "column", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "16px", padding: "0 14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "11px 0" }}>
                <span style={{ flex: "none", display: "flex" }}>
                  <span style={{ width: "46px", fontSize: "13px", fontWeight: "600" }}>3:00</span>
                </span>
                <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "500" }}>Hetal Joshi · call</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Finalise 400 bottles</span>
                </div>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Hot</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "11px 0", borderTop: "1px solid #EEEBE6" }}>
                <span style={{ flex: "none", display: "flex" }}>
                  <span style={{ width: "46px", fontSize: "13px", fontWeight: "600" }}>4:30</span>
                </span>
                <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "500" }}>Sunita Desai · meeting</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Desai Mart office</span>
                </div>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Reminded</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "11px 0", borderTop: "1px solid #EEEBE6" }}>
                <span style={{ flex: "none", display: "flex" }}>
                  <span style={{ width: "46px", fontSize: "13px", fontWeight: "600" }}>6:00</span>
                </span>
                <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "500" }}>Freshly Co. · demo</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Showroom · Mehul</span>
                </div>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Awaiting</span>
              </div>
            </div>
          </section>
        </div>
        <nav aria-label="App" style={{ position: "absolute", left: "0", right: "0", bottom: "0", display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", padding: "8px 6px 26px", background: "#FFFFFF", borderTop: "1px solid #E7E4DE" }}>
          <a href="#/mobile" aria-current="page" style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", minHeight: "48px", justifyContent: "center", textDecoration: "none", color: "#141414", fontSize: "11px", fontWeight: "600" }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FF4D31" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
