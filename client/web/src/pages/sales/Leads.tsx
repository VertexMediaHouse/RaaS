// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function Leads() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Sales</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Leads</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Every lead from every source lands here, already replied to and scored by AI.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <div role="group" aria-label="View" style={{ display: "flex", padding: "3px", border: "1px solid #E2DED7", borderRadius: "10px", background: "#FFFFFF" }}>
              <button aria-pressed="true" style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "#141414", fontFamily: "inherit", fontSize: "13px", fontWeight: "500", color: "#FFFFFF", cursor: "pointer" }}>List</button>
              <button style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "transparent", fontFamily: "inherit", fontSize: "13px", color: "#5F5B55", cursor: "pointer" }}>Board</button>
            </div>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />
              </svg>
              Import
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Add lead
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(160px, 100%), 1fr))", gap: "12px", alignItems: "start" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px", padding: "14px", borderRadius: "10px", background: "#FAF9F7" }}>
              <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>All leads</span>
              <span style={{ fontSize: "22px", fontWeight: "600", whiteSpace: "nowrap" }}>286</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px", padding: "14px", borderRadius: "10px", background: "#FAF9F7" }}>
              <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>New today</span>
              <span style={{ fontSize: "22px", fontWeight: "600", whiteSpace: "nowrap" }}>14</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px", padding: "14px", borderRadius: "10px", background: "#FAF9F7" }}>
              <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Hot</span>
              <span style={{ fontSize: "22px", fontWeight: "600", whiteSpace: "nowrap" }}>23</span>
              <span style={{ fontSize: "12px", color: "#6E6963" }}>AI-scored</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px", padding: "14px", borderRadius: "10px", background: "#FAF9F7" }}>
              <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Unassigned</span>
              <span style={{ fontSize: "22px", fontWeight: "600", whiteSpace: "nowrap" }}>7</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px", padding: "14px", borderRadius: "10px", background: "#FAF9F7" }}>
              <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Follow-ups due</span>
              <span style={{ fontSize: "22px", fontWeight: "600", whiteSpace: "nowrap" }}>16</span>
              <span style={{ fontSize: "12px", color: "#6E6963" }}>today</span>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Source</span>
              {" All"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Stage</span>
              {" All"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Owner</span>
              {" Everyone"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Score</span>
              {" All"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Created</span>
              {" This month"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <span style={{ marginLeft: "auto", fontSize: "13px", color: "#5F5B55" }}>Showing 10 of 286</span>
          </div>
          <section aria-labelledby="leads-h20" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
              <h2 id="leads-h20" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Leads</h2>
              <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />
                    </svg>
                    Export
                  </button>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Assign selected</button>
                </div>
              </div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="t" style={{ minWidth: "1000px" }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: "16%" }}>Lead</th>
                    <th scope="col" style={{ width: "9%" }}>Source</th>
                    <th scope="col" style={{ width: "18%" }}>Interested in</th>
                    <th scope="col" style={{ width: "9%", textAlign: "right" }}>Value</th>
                    <th scope="col" style={{ width: "13%" }}>Stage</th>
                    <th scope="col" style={{ width: "8%" }}>Score</th>
                    <th scope="col" style={{ width: "11%" }}>Owner</th>
                    <th scope="col" style={{ width: "16%" }}>Last activity</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Hetal Joshi</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Joshi Gifts</span>
                      </div>
                    </th>
                    <td>Meta ads</td>
                    <td>Corporate gifting · 400 bottles</td>
                    <td style={{ textAlign: "right" }}>₹1.46 L</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Meeting booked</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Hot</span>
                    </td>
                    <td>Priya S.</td>
                    <td>
                      <span style={{ color: "#5F5B55" }}>Called 10 min ago</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Rajesh Kumar</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>RK Traders</span>
                      </div>
                    </th>
                    <td>IndiaMART</td>
                    <td>Dealership · Rajkot</td>
                    <td style={{ textAlign: "right" }}>₹6 L / yr</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Qualified</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Hot</span>
                    </td>
                    <td>Mehul J.</td>
                    <td>
                      <span style={{ color: "#5F5B55" }}>AI chat 18 min ago</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Purchase team</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Ananya Hotels</span>
                      </div>
                    </th>
                    <td>Website</td>
                    <td>Monthly kitchen supply</td>
                    <td style={{ textAlign: "right" }}>₹85k / mo</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E6E4F7", color: "#3E3794", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Proposal sent</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Warm</span>
                    </td>
                    <td>Priya S.</td>
                    <td>
                      <span style={{ color: "#5F5B55" }}>Quote viewed 1 h ago</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Farida Shaikh</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>—</span>
                      </div>
                    </th>
                    <td>WhatsApp</td>
                    <td>Wedding gifting · 250 sets</td>
                    <td style={{ textAlign: "right" }}>₹2.1 L</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Contacted</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Warm</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                        <span style={{ width: "18px", height: "18px", flex: "none", borderRadius: "50%", background: "#141414", display: "grid", placeItems: "center" }}>
                          <svg width="9" height="9" viewBox="0 0 28 28" aria-hidden="true">
                            <path d="M9 6l10 8-10 8" fill="none" stroke="#FF4D31" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                        AI agent
                      </span>
                    </td>
                    <td>
                      <span style={{ color: "#5F5B55" }}>AI chat 2 h ago</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Kiran Mehta</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>ShopKart</span>
                      </div>
                    </th>
                    <td>IndiaMART</td>
                    <td>Online reseller · reorder</td>
                    <td style={{ textAlign: "right" }}>₹1.2 L</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>New</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Warm</span>
                    </td>
                    <td>
                      <span style={{ color: "#6E6963" }}>Unassigned</span>
                    </td>
                    <td>
                      <span style={{ color: "#5F5B55" }}>AI chat 3 h ago</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Vivek Rao</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Rao Kitchenware</span>
                      </div>
                    </th>
                    <td>Google</td>
                    <td>Retail order · 120 pans</td>
                    <td style={{ textAlign: "right" }}>₹72k</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Qualified</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Hot</span>
                    </td>
                    <td>Mehul J.</td>
                    <td>
                      <span style={{ color: "#5F5B55" }}>AI call 5 h ago</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Sunita Desai</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Desai Mart</span>
                      </div>
                    </th>
                    <td>Referral</td>
                    <td>Store opening stock</td>
                    <td style={{ textAlign: "right" }}>₹3.4 L</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Negotiation</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Hot</span>
                    </td>
                    <td>Priya S.</td>
                    <td>
                      <span style={{ color: "#5F5B55" }}>Meeting yesterday</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Imran Sheikh</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Sheikh Caterers</span>
                      </div>
                    </th>
                    <td>Meta ads</td>
                    <td>Hotel pans · 60 pcs</td>
                    <td style={{ textAlign: "right" }}>₹54k</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Contacted</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Cold</span>
                    </td>
                    <td>Mehul J.</td>
                    <td>
                      <span style={{ color: "#5F5B55" }}>Email 1 d ago</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Pooja Nair</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Freshly Co.</span>
                      </div>
                    </th>
                    <td>Website</td>
                    <td>Branded flasks · 200</td>
                    <td style={{ textAlign: "right" }}>₹96k</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>New</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Warm</span>
                    </td>
                    <td>
                      <span style={{ color: "#6E6963" }}>Unassigned</span>
                    </td>
                    <td>
                      <span style={{ color: "#5F5B55" }}>Form 1 d ago</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Nikhil Parmar</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>—</span>
                      </div>
                    </th>
                    <td>Google</td>
                    <td>Lunch boxes · 30</td>
                    <td style={{ textAlign: "right" }}>₹14k</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Contacted</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Cold</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                        <span style={{ width: "18px", height: "18px", flex: "none", borderRadius: "50%", background: "#141414", display: "grid", placeItems: "center" }}>
                          <svg width="9" height="9" viewBox="0 0 28 28" aria-hidden="true">
                            <path d="M9 6l10 8-10 8" fill="none" stroke="#FF4D31" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                        AI agent
                      </span>
                    </td>
                    <td>
                      <span style={{ color: "#5F5B55" }}>AI call 2 d ago</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </Mock>
  );
}
