// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function Overview() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Accounts</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Accounts</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Money in, money out and who owes you. Your books stay in Tally; RaaS keeps them up to date.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <div role="group" aria-label="Range" style={{ display: "flex", padding: "3px", border: "1px solid #E2DED7", borderRadius: "10px", background: "#FFFFFF" }}>
              <button aria-pressed="true" style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "#141414", fontFamily: "inherit", fontSize: "13px", fontWeight: "500", color: "#FFFFFF", cursor: "pointer" }}>This month</button>
              <button style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "transparent", fontFamily: "inherit", fontSize: "13px", color: "#5F5B55", cursor: "pointer" }}>Quarter</button>
              <button style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "transparent", fontFamily: "inherit", fontSize: "13px", color: "#5F5B55", cursor: "pointer" }}>Year</button>
            </div>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Record payment
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", gap: "16px", alignItems: "start" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Received this month</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>
                ₹14.6
                <span style={{ fontSize: "18px", fontWeight: "500", color: "#5F5B55" }}>{" L"}</span>
              </span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>↑ 12%</span>
                vs 1–16 Nov
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>To receive</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>
                ₹9.6
                <span style={{ fontSize: "18px", fontWeight: "500", color: "#5F5B55" }}>{" L"}</span>
              </span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FDE7E2", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>3 overdue</span>
                11 invoices
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>To pay</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>
                ₹4.2
                <span style={{ fontSize: "18px", fontWeight: "500", color: "#5F5B55" }}>{" L"}</span>
              </span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>6 supplier bills</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Bank balance</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>
                ₹21.3
                <span style={{ fontSize: "18px", fontWeight: "500", color: "#5F5B55" }}>{" L"}</span>
              </span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>from Tally · 12 min ago</span>
            </div>
          </div>
          <section aria-labelledby="overview-h36" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
              <h2 id="overview-h36" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Money to receive</h2>
              <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>
                <span>Reminders go on WhatsApp every 4 days</span>
              </div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="t" style={{ minWidth: "860px" }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: "22%" }}>Client</th>
                    <th scope="col" style={{ width: "14%" }}>Invoice</th>
                    <th scope="col" style={{ width: "13%", textAlign: "right" }}>Amount</th>
                    <th scope="col" style={{ width: "11%" }}>Due</th>
                    <th scope="col" style={{ width: "11%" }}>Late by</th>
                    <th scope="col" style={{ width: "14%" }}>Reminders</th>
                    <th scope="col" style={{ width: "15%", textAlign: "right" }} />
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Shah Retail</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>3 stores</span>
                      </div>
                    </th>
                    <td>INV-2026-342</td>
                    <td style={{ textAlign: "right" }}>₹1,85,000</td>
                    <td>25 Nov</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FDE7E2", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>21 days</span>
                    </td>
                    <td>4 sent · AI call today</td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Remind</button>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Ghanshyam Stores</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Dealer</span>
                      </div>
                    </th>
                    <td>INV-2026-351</td>
                    <td style={{ textAlign: "right" }}>₹2,40,000</td>
                    <td>5 Dec</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FDE7E2", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>11 days</span>
                    </td>
                    <td>2 sent</td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Remind</button>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Rao Kitchenware</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Retail</span>
                      </div>
                    </th>
                    <td>INV-2026-355</td>
                    <td style={{ textAlign: "right" }}>₹58,000</td>
                    <td>12 Dec</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>4 days</span>
                    </td>
                    <td>1 sent</td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Remind</button>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Kavya Exports</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Export</span>
                      </div>
                    </th>
                    <td>INV-2026-361</td>
                    <td style={{ textAlign: "right" }}>₹2,10,000</td>
                    <td>22 Dec</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Due in 6 days</span>
                    </td>
                    <td>Scheduled 20 Dec</td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>View</button>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Desai Mart</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Retail</span>
                      </div>
                    </th>
                    <td>INV-2026-363</td>
                    <td style={{ textAlign: "right" }}>₹62,400</td>
                    <td>30 Dec</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Due in 14 days</span>
                    </td>
                    <td>Scheduled 27 Dec</td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>View</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))", gap: "16px", alignItems: "start" }}>
            <section aria-labelledby="overview-h34" style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <h2 id="overview-h34" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Money in and out</h2>
                <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>Last 6 months</div>
              </div>
              <div style={{ display: "flex", gap: "6px", paddingTop: "6px" }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", flex: "1" }}>
                  <div style={{ height: "160px", display: "flex", alignItems: "flex-end", gap: "4px" }}>
                    <div title="In ₹18.2 L" style={{ width: "16px", height: "97px", borderRadius: "4px 4px 0 0", background: "#141414" }} />
                    <div title="Out ₹15.1 L" style={{ width: "16px", height: "81px", borderRadius: "4px 4px 0 0", background: "#FF4D31" }} />
                  </div>
                  <span style={{ fontSize: "12px", color: "#5F5B55" }}>Jul</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", flex: "1" }}>
                  <div style={{ height: "160px", display: "flex", alignItems: "flex-end", gap: "4px" }}>
                    <div title="In ₹21.4 L" style={{ width: "16px", height: "114px", borderRadius: "4px 4px 0 0", background: "#141414" }} />
                    <div title="Out ₹17.9 L" style={{ width: "16px", height: "95px", borderRadius: "4px 4px 0 0", background: "#FF4D31" }} />
                  </div>
                  <span style={{ fontSize: "12px", color: "#5F5B55" }}>Aug</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", flex: "1" }}>
                  <div style={{ height: "160px", display: "flex", alignItems: "flex-end", gap: "4px" }}>
                    <div title="In ₹19.8 L" style={{ width: "16px", height: "106px", borderRadius: "4px 4px 0 0", background: "#141414" }} />
                    <div title="Out ₹16.2 L" style={{ width: "16px", height: "86px", borderRadius: "4px 4px 0 0", background: "#FF4D31" }} />
                  </div>
                  <span style={{ fontSize: "12px", color: "#5F5B55" }}>Sep</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", flex: "1" }}>
                  <div style={{ height: "160px", display: "flex", alignItems: "flex-end", gap: "4px" }}>
                    <div title="In ₹24.6 L" style={{ width: "16px", height: "131px", borderRadius: "4px 4px 0 0", background: "#141414" }} />
                    <div title="Out ₹18.3 L" style={{ width: "16px", height: "98px", borderRadius: "4px 4px 0 0", background: "#FF4D31" }} />
                  </div>
                  <span style={{ fontSize: "12px", color: "#5F5B55" }}>Oct</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", flex: "1" }}>
                  <div style={{ height: "160px", display: "flex", alignItems: "flex-end", gap: "4px" }}>
                    <div title="In ₹27.8 L" style={{ width: "16px", height: "148px", borderRadius: "4px 4px 0 0", background: "#141414" }} />
                    <div title="Out ₹19.6 L" style={{ width: "16px", height: "105px", borderRadius: "4px 4px 0 0", background: "#FF4D31" }} />
                  </div>
                  <span style={{ fontSize: "12px", color: "#5F5B55" }}>Nov</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", flex: "1" }}>
                  <div style={{ height: "160px", display: "flex", alignItems: "flex-end", gap: "4px" }}>
                    <div title="In ₹14.6 L" style={{ width: "16px", height: "78px", borderRadius: "4px 4px 0 0", background: "#141414" }} />
                    <div title="Out ₹9.4 L" style={{ width: "16px", height: "50px", borderRadius: "4px 4px 0 0", background: "#FF4D31" }} />
                  </div>
                  <span style={{ fontSize: "12px", color: "#5F5B55" }}>Dec*</span>
                </div>
              </div>
              <div style={{ display: "flex", gap: "16px", fontSize: "12.5px", color: "#5F5B55" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#141414" }} />
                  In
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#FF4D31" }} />
                  Out
                </span>
                <span>* December so far · ₹ lakh</span>
              </div>
            </section>
            <section aria-labelledby="overview-h35" style={{ display: "flex", flexDirection: "column", gap: "6px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <h2 id="overview-h35" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Books</h2>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "12px 0" }}>
                <span style={{ flex: "none", display: "flex" }}>
                  <span style={{ width: "36px", height: "36px", flex: "none", borderRadius: "10px", background: "#E4F2EA", display: "grid", placeItems: "center" }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
                    </svg>
                  </span>
                </span>
                <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "500" }}>TallyPrime connected</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Last sync 12 min ago · 46 entries pushed today</span>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "12px 0", borderTop: "1px solid #EEEBE6" }}>
                <span style={{ flex: "none", display: "flex" }}>
                  <span style={{ width: "36px", height: "36px", flex: "none", borderRadius: "10px", background: "#FFE9E4", display: "grid", placeItems: "center" }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#C2361D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M6 3h8l4 4v14H6z" />
                      <path d="M14 3v4h4M9 12h6M9 16h6" />
                    </svg>
                  </span>
                </span>
                <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "500" }}>4 entries to review</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Bills read from photos, AI not sure about 1</span>
                </div>
                <a href="#/ca-review" style={{ fontSize: "13px", fontWeight: "500" }}>Review</a>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "12px 0", borderTop: "1px solid #EEEBE6" }}>
                <span style={{ flex: "none", display: "flex" }}>
                  <span style={{ width: "36px", height: "36px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="12" cy="8" r="4" />
                      <path d="M4.5 20c1-4 4-6 7.5-6s6.5 2 7.5 6" />
                    </svg>
                  </span>
                </span>
                <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "500" }}>{"CA: Mehta & Associates"}</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>November pack sent 3 Dec · opened</span>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </Mock>
  );
}
