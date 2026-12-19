// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../mock';

export default function Events() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Events</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Events</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Business events near you. Register in one tap and turn every stall visitor into a lead.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3.5" y="5" width="17" height="15" rx="2" />
                <path d="M3.5 10h17M8 3v4M16 3v4" />
              </svg>
              My events
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              List your event
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>City</span>
              {" Gujarat"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Industry</span>
              {" All"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Month</span>
              {" Jan–Feb"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <span style={{ marginLeft: "auto", fontSize: "13px", color: "#5F5B55" }}>Sample listings · organisers shown as placeholders</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 340px", gap: "16px", alignItems: "start" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", gap: "16px", alignItems: "start" }}>
              <article style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "16px", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
                <div data-picture-slot="" style={{ width: "100%", aspectRatio: "5 / 2", borderRadius: "10px", background: "#EFEBE4", display: "grid", placeItems: "center", fontSize: "12px", color: "#5F5B55" }}>Event banner</div>
                <div style={{ display: "flex", gap: "14px" }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "52px", height: "56px", flex: "none", borderRadius: "10px", background: "#141414", color: "#FFFFFF" }}>
                    <span style={{ fontSize: "20px", fontWeight: "600", lineHeight: "1" }}>9</span>
                    <span style={{ fontSize: "11px", color: "#CFCAC2" }}>JAN</span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: "0" }}>
                    <span style={{ fontSize: "15px", fontWeight: "600", lineHeight: "1.3" }}>Ahmedabad MSME Expo 2027</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Ahmedabad · [Organiser]</span>
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  <span style={{ display: "inline-block", padding: "3px 8px", borderRadius: "6px", background: "#F1EEE9", fontSize: "11.5px", whiteSpace: "nowrap" }}>Trade expo</span>
                  <span style={{ display: "inline-block", padding: "3px 8px", borderRadius: "6px", background: "#F1EEE9", fontSize: "11.5px", whiteSpace: "nowrap" }}>14 RaaS businesses going</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "10px", borderTop: "1px solid #EEEBE6" }}>
                  <a href="#" style={{ fontSize: "13px", fontWeight: "500" }}>Details</a>
                  <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Registered</span>
                </div>
              </article>
              <article style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "16px", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
                <div data-picture-slot="" style={{ width: "100%", aspectRatio: "5 / 2", borderRadius: "10px", background: "#EFEBE4", display: "grid", placeItems: "center", fontSize: "12px", color: "#5F5B55" }}>Event banner</div>
                <div style={{ display: "flex", gap: "14px" }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "52px", height: "56px", flex: "none", borderRadius: "10px", background: "#141414", color: "#FFFFFF" }}>
                    <span style={{ fontSize: "20px", fontWeight: "600", lineHeight: "1" }}>17</span>
                    <span style={{ fontSize: "11px", color: "#CFCAC2" }}>JAN</span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: "0" }}>
                    <span style={{ fontSize: "15px", fontWeight: "600", lineHeight: "1.3" }}>{"Home & Kitchen Trade Fair"}</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Mumbai · [Organiser]</span>
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  <span style={{ display: "inline-block", padding: "3px 8px", borderRadius: "6px", background: "#F1EEE9", fontSize: "11.5px", whiteSpace: "nowrap" }}>Trade fair</span>
                  <span style={{ display: "inline-block", padding: "3px 8px", borderRadius: "6px", background: "#F1EEE9", fontSize: "11.5px", whiteSpace: "nowrap" }}>6 RaaS businesses going</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "10px", borderTop: "1px solid #EEEBE6" }}>
                  <a href="#" style={{ fontSize: "13px", fontWeight: "500" }}>Details</a>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Register</button>
                </div>
              </article>
              <article style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "16px", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
                <div data-picture-slot="" style={{ width: "100%", aspectRatio: "5 / 2", borderRadius: "10px", background: "#EFEBE4", display: "grid", placeItems: "center", fontSize: "12px", color: "#5F5B55" }}>Event banner</div>
                <div style={{ display: "flex", gap: "14px" }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "52px", height: "56px", flex: "none", borderRadius: "10px", background: "#141414", color: "#FFFFFF" }}>
                    <span style={{ fontSize: "20px", fontWeight: "600", lineHeight: "1" }}>23</span>
                    <span style={{ fontSize: "11px", color: "#CFCAC2" }}>JAN</span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: "0" }}>
                    <span style={{ fontSize: "15px", fontWeight: "600", lineHeight: "1.3" }}>{"Retail & Distribution Meet"}</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Ahmedabad · [Organiser]</span>
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  <span style={{ display: "inline-block", padding: "3px 8px", borderRadius: "6px", background: "#F1EEE9", fontSize: "11.5px", whiteSpace: "nowrap" }}>Networking</span>
                  <span style={{ display: "inline-block", padding: "3px 8px", borderRadius: "6px", background: "#F1EEE9", fontSize: "11.5px", whiteSpace: "nowrap" }}>21 RaaS businesses going</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "10px", borderTop: "1px solid #EEEBE6" }}>
                  <a href="#" style={{ fontSize: "13px", fontWeight: "500" }}>Details</a>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Register</button>
                </div>
              </article>
              <article style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "16px", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
                <div data-picture-slot="" style={{ width: "100%", aspectRatio: "5 / 2", borderRadius: "10px", background: "#EFEBE4", display: "grid", placeItems: "center", fontSize: "12px", color: "#5F5B55" }}>Event banner</div>
                <div style={{ display: "flex", gap: "14px" }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "52px", height: "56px", flex: "none", borderRadius: "10px", background: "#141414", color: "#FFFFFF" }}>
                    <span style={{ fontSize: "20px", fontWeight: "600", lineHeight: "1" }}>6</span>
                    <span style={{ fontSize: "11px", color: "#CFCAC2" }}>FEB</span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: "0" }}>
                    <span style={{ fontSize: "15px", fontWeight: "600", lineHeight: "1.3" }}>Export Readiness Workshop</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Vadodara · [Organiser]</span>
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  <span style={{ display: "inline-block", padding: "3px 8px", borderRadius: "6px", background: "#F1EEE9", fontSize: "11.5px", whiteSpace: "nowrap" }}>Workshop</span>
                  <span style={{ display: "inline-block", padding: "3px 8px", borderRadius: "6px", background: "#F1EEE9", fontSize: "11.5px", whiteSpace: "nowrap" }}>4 RaaS businesses going</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "10px", borderTop: "1px solid #EEEBE6" }}>
                  <a href="#" style={{ fontSize: "13px", fontWeight: "500" }}>Details</a>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Register</button>
                </div>
              </article>
              <article style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "16px", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
                <div data-picture-slot="" style={{ width: "100%", aspectRatio: "5 / 2", borderRadius: "10px", background: "#EFEBE4", display: "grid", placeItems: "center", fontSize: "12px", color: "#5F5B55" }}>Event banner</div>
                <div style={{ display: "flex", gap: "14px" }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "52px", height: "56px", flex: "none", borderRadius: "10px", background: "#141414", color: "#FFFFFF" }}>
                    <span style={{ fontSize: "20px", fontWeight: "600", lineHeight: "1" }}>14</span>
                    <span style={{ fontSize: "11px", color: "#CFCAC2" }}>FEB</span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: "0" }}>
                    <span style={{ fontSize: "15px", fontWeight: "600", lineHeight: "1.3" }}>Corporate Gifting Show</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Bengaluru · [Organiser]</span>
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  <span style={{ display: "inline-block", padding: "3px 8px", borderRadius: "6px", background: "#F1EEE9", fontSize: "11.5px", whiteSpace: "nowrap" }}>Trade fair</span>
                  <span style={{ display: "inline-block", padding: "3px 8px", borderRadius: "6px", background: "#F1EEE9", fontSize: "11.5px", whiteSpace: "nowrap" }}>3 RaaS businesses going</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "10px", borderTop: "1px solid #EEEBE6" }}>
                  <a href="#" style={{ fontSize: "13px", fontWeight: "500" }}>Details</a>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Register</button>
                </div>
              </article>
              <article style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "16px", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
                <div data-picture-slot="" style={{ width: "100%", aspectRatio: "5 / 2", borderRadius: "10px", background: "#EFEBE4", display: "grid", placeItems: "center", fontSize: "12px", color: "#5F5B55" }}>Event banner</div>
                <div style={{ display: "flex", gap: "14px" }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "52px", height: "56px", flex: "none", borderRadius: "10px", background: "#141414", color: "#FFFFFF" }}>
                    <span style={{ fontSize: "20px", fontWeight: "600", lineHeight: "1" }}>28</span>
                    <span style={{ fontSize: "11px", color: "#CFCAC2" }}>FEB</span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: "0" }}>
                    <span style={{ fontSize: "15px", fontWeight: "600", lineHeight: "1.3" }}>SME Founders Night</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Ahmedabad · [Organiser]</span>
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  <span style={{ display: "inline-block", padding: "3px 8px", borderRadius: "6px", background: "#F1EEE9", fontSize: "11.5px", whiteSpace: "nowrap" }}>Networking</span>
                  <span style={{ display: "inline-block", padding: "3px 8px", borderRadius: "6px", background: "#F1EEE9", fontSize: "11.5px", whiteSpace: "nowrap" }}>32 RaaS businesses going</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "10px", borderTop: "1px solid #EEEBE6" }}>
                  <a href="#" style={{ fontSize: "13px", fontWeight: "500" }}>Details</a>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Register</button>
                </div>
              </article>
            </div>
            <section aria-labelledby="events-h43" style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <h2 id="events-h43" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Last event: Kitchen Fair, Oct</h2>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(90px, 100%), 1fr))", gap: "8px", alignItems: "start" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", padding: "14px", borderRadius: "10px", background: "#FAF9F7" }}>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Cards scanned</span>
                    <span style={{ fontSize: "22px", fontWeight: "600", whiteSpace: "nowrap" }}>64</span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", padding: "14px", borderRadius: "10px", background: "#FAF9F7" }}>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Became leads</span>
                    <span style={{ fontSize: "22px", fontWeight: "600", whiteSpace: "nowrap" }}>64</span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", padding: "14px", borderRadius: "10px", background: "#FAF9F7" }}>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Won</span>
                    <span style={{ fontSize: "22px", fontWeight: "600", whiteSpace: "nowrap" }}>9</span>
                    <span style={{ fontSize: "12px", color: "#6E6963" }}>₹7.8 L</span>
                  </div>
                </div>
                <p style={{ margin: "0", fontSize: "13px", lineHeight: "1.5", color: "#5F5B55" }}>
                  At your stall, scan visiting cards with the app. Each one becomes a lead and gets a WhatsApp follow-up the same evening.
                </p>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="3" width="18" height="18" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.3" cy="6.7" r=".8" />
                  </svg>
                  Open event lead capture
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </Mock>
  );
}
