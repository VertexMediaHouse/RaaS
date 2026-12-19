// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function LeadSources() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Sales</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Lead sources</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Every place leads come from, what each costs and what it brings in.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Connect a source
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 360px", gap: "16px", alignItems: "start" }}>
            <section aria-labelledby="leadsources-h56" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
                <h2 id="leadsources-h56" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Sources this month</h2>
                <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>1–16 Dec</div>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="t" style={{ minWidth: "900px" }}>
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: "20%" }}>Source</th>
                      <th scope="col" style={{ width: "9%" }}>Status</th>
                      <th scope="col" style={{ width: "8%", textAlign: "right" }}>Leads</th>
                      <th scope="col" style={{ width: "12%" }}>Last lead</th>
                      <th scope="col" style={{ width: "12%", textAlign: "right" }}>Spend</th>
                      <th scope="col" style={{ width: "12%", textAlign: "right" }}>Cost per lead</th>
                      <th scope="col" style={{ width: "7%", textAlign: "right" }}>Won</th>
                      <th scope="col" style={{ width: "12%", textAlign: "right" }}>Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Meta lead ads</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Facebook + Instagram forms</span>
                        </div>
                      </th>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Live</span>
                      </td>
                      <td style={{ textAlign: "right" }}>84</td>
                      <td>3 min ago</td>
                      <td style={{ textAlign: "right" }}>₹11,900</td>
                      <td style={{ textAlign: "right" }}>₹142</td>
                      <td style={{ textAlign: "right" }}>3</td>
                      <td style={{ textAlign: "right" }}>₹4.2 L</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>IndiaMART</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Buyer enquiries, every 5 min</span>
                        </div>
                      </th>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Live</span>
                      </td>
                      <td style={{ textAlign: "right" }}>71</td>
                      <td>18 min ago</td>
                      <td style={{ textAlign: "right" }}>₹6,000 / mo</td>
                      <td style={{ textAlign: "right" }}>₹85</td>
                      <td style={{ textAlign: "right" }}>2</td>
                      <td style={{ textAlign: "right" }}>₹7.4 L</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Google</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Profile calls, chats, ads</span>
                        </div>
                      </th>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Live</span>
                      </td>
                      <td style={{ textAlign: "right" }}>52</td>
                      <td>1 h ago</td>
                      <td style={{ textAlign: "right" }}>₹6,400</td>
                      <td style={{ textAlign: "right" }}>₹123</td>
                      <td style={{ textAlign: "right" }}>1</td>
                      <td style={{ textAlign: "right" }}>₹0.9 L</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Website</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Contact and quote forms</span>
                        </div>
                      </th>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Live</span>
                      </td>
                      <td style={{ textAlign: "right" }}>38</td>
                      <td>2 h ago</td>
                      <td style={{ textAlign: "right" }}>—</td>
                      <td style={{ textAlign: "right" }}>—</td>
                      <td style={{ textAlign: "right" }}>1</td>
                      <td style={{ textAlign: "right" }}>₹1.4 L</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>WhatsApp</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Click-to-chat and direct</span>
                        </div>
                      </th>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Live</span>
                      </td>
                      <td style={{ textAlign: "right" }}>26</td>
                      <td>2 h ago</td>
                      <td style={{ textAlign: "right" }}>—</td>
                      <td style={{ textAlign: "right" }}>—</td>
                      <td style={{ textAlign: "right" }}>1</td>
                      <td style={{ textAlign: "right" }}>₹2.1 L</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Referrals</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Added by the team</span>
                        </div>
                      </th>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Manual</span>
                      </td>
                      <td style={{ textAlign: "right" }}>15</td>
                      <td>yesterday</td>
                      <td style={{ textAlign: "right" }}>—</td>
                      <td style={{ textAlign: "right" }}>—</td>
                      <td style={{ textAlign: "right" }}>1</td>
                      <td style={{ textAlign: "right" }}>₹2.4 L</td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr>
                      <td style={{ fontWeight: "600" }}>All sources</td>
                      <td style={{ fontWeight: "600" }}>
                        <br />
                      </td>
                      <td style={{ fontWeight: "600", textAlign: "right" }}>286</td>
                      <td style={{ fontWeight: "600" }}>
                        <br />
                      </td>
                      <td style={{ fontWeight: "600", textAlign: "right" }}>₹24,300</td>
                      <td style={{ fontWeight: "600", textAlign: "right" }}>₹85</td>
                      <td style={{ fontWeight: "600", textAlign: "right" }}>9</td>
                      <td style={{ fontWeight: "600", textAlign: "right" }}>₹18.4 L</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <section aria-labelledby="leadsources-h54" style={{ display: "flex", flexDirection: "column", gap: "4px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                  <h2 id="leadsources-h54" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Who gets which lead</h2>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 0" }}>
                  <span style={{ flex: "none", display: "flex" }}>
                    <span style={{ width: "32px", height: "32px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M13 3L5 14h6l-1 7 8-11h-6z" />
                      </svg>
                    </span>
                  </span>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>Every new lead</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>AI replies on WhatsApp first, within a minute</span>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", display: "flex" }}>
                    <span style={{ width: "32px", height: "32px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="9" cy="8" r="3.5" />
                        <path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.4 3.5 5.2" />
                      </svg>
                    </span>
                  </span>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>IndiaMART and dealer enquiries</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Mehul J.</span>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", display: "flex" }}>
                    <span style={{ width: "32px", height: "32px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="9" cy="8" r="3.5" />
                        <path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.4 3.5 5.2" />
                      </svg>
                    </span>
                  </span>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>Meta ads and website</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Turn by turn: Priya, then Mehul</span>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", display: "flex" }}>
                    <span style={{ width: "32px", height: "32px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9z" />
                      </svg>
                    </span>
                  </span>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>Value above ₹2 L</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Also alert Rakesh on the app</span>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", display: "flex" }}>
                    <span style={{ width: "32px", height: "32px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
                      </svg>
                    </span>
                  </span>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>Same phone number twice</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Merged into one lead · 37 merged this month</span>
                  </div>
                </div>
                <div style={{ paddingTop: "12px" }}>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="3" />
                      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
                    </svg>
                    Edit rules
                  </button>
                </div>
              </section>
              <section aria-labelledby="leadsources-h55" style={{ display: "flex", flexDirection: "column", gap: "4px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                  <h2 id="leadsources-h55" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Add a source</h2>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 0" }}>
                  <span style={{ flex: "none", display: "flex" }}>
                    <span style={{ width: "32px", height: "32px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z" />
                      </svg>
                    </span>
                  </span>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>JustDial</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Enquiries from your listing</span>
                  </div>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Connect</button>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", display: "flex" }}>
                    <span style={{ width: "32px", height: "32px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z" />
                      </svg>
                    </span>
                  </span>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>TradeIndia</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>B2B buyer enquiries</span>
                  </div>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Connect</button>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", display: "flex" }}>
                    <span style={{ width: "32px", height: "32px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M6 3h8l4 4v14H6z" />
                        <path d="M14 3v4h4M9 12h6M9 16h6" />
                      </svg>
                    </span>
                  </span>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>Excel / CSV import</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Old leads from a sheet</span>
                  </div>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Connect</button>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </Mock>
  );
}
