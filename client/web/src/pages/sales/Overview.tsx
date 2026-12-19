// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function Overview() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Sales</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Sales</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Revenue against target, who is selling, and the deals that matter this week.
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
              Add deal
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", gap: "16px", alignItems: "start" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Revenue won</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>
                ₹18.4
                <span style={{ fontSize: "18px", fontWeight: "500", color: "#5F5B55" }}>{" L"}</span>
              </span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>74% of target</span>
                target ₹25 L
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Open pipeline</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>
                ₹1.68
                <span style={{ fontSize: "18px", fontWeight: "500", color: "#5F5B55" }}>{" Cr"}</span>
              </span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>136 deals</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Win rate</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>21%</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>↑ 4 pts</span>
                vs November
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Days to close</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>11</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>↓ 6 days</span>
                average this month
              </span>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(480px, 100%), 1fr))", gap: "16px", alignItems: "start" }}>
            <section aria-labelledby="overview-h48" style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <h2 id="overview-h48" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>December target</h2>
                <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>Forecast from open deals</div>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "12px" }}>
                <span style={{ fontSize: "30px", fontWeight: "600" }}>
                  {"₹18.4 L "}
                  <span style={{ fontSize: "16px", fontWeight: "500", color: "#5F5B55" }}>of ₹25 L</span>
                </span>
                <span style={{ fontSize: "13px", color: "#5F5B55" }}>15 days left</span>
              </div>
              <div style={{ position: "relative", height: "14px", borderRadius: "999px", background: "#F1EEE9" }}>
                <div style={{ position: "absolute", inset: "0 auto 0 0", width: "96.4%", borderRadius: "999px", background: "#FFD5CA" }} />
                <div style={{ position: "absolute", inset: "0 auto 0 0", width: "73.6%", borderRadius: "999px", background: "#141414" }} />
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "16px", fontSize: "12.5px", color: "#5F5B55" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#141414" }} />
                  Won ₹18.4 L
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#FFD5CA" }} />
                  Likely by 31 Dec ₹24.1 L
                </span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", padding: "12px 14px", borderRadius: "10px", background: "#FAF9F7", border: "1px solid #EEEBE6" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: "600" }}>
                  <svg width="12" height="12" viewBox="0 0 28 28" aria-hidden="true">
                    <path d="M9 6l10 8-10 8" fill="none" stroke="#FF4D31" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  What gets you there
                </span>
                <span style={{ fontSize: "13px", lineHeight: "1.5", color: "#2E2C29" }}>
                  Close Desai Mart (₹3.4 L) and Joshi Gifts (₹1.46 L) this week, and you need ₹1.8 L more. RK Traders' dealership (₹6 L / yr) would cover it.
                </span>
              </div>
            </section>
            <section aria-labelledby="overview-h51" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
                <h2 id="overview-h51" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Team this month</h2>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="t" style={{ minWidth: "720px" }}>
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: "22%" }}>Salesperson</th>
                      <th scope="col" style={{ width: "10%", textAlign: "right" }}>Leads</th>
                      <th scope="col" style={{ width: "12%", textAlign: "right" }}>Meetings</th>
                      <th scope="col" style={{ width: "11%", textAlign: "right" }}>Quotes</th>
                      <th scope="col" style={{ width: "9%", textAlign: "right" }}>Won</th>
                      <th scope="col" style={{ width: "14%", textAlign: "right" }}>Revenue</th>
                      <th scope="col" style={{ width: "22%" }}>Target</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
                          <span style={{ width: "30px", height: "30px", flex: "none", borderRadius: "50%", background: "#E3EDF7", color: "#1F5785", display: "grid", placeItems: "center", fontSize: "10.2px", fontWeight: "600" }}>PS</span>
                          Priya S.
                        </span>
                      </th>
                      <td style={{ textAlign: "right" }}>98</td>
                      <td style={{ textAlign: "right" }}>14</td>
                      <td style={{ textAlign: "right" }}>12</td>
                      <td style={{ textAlign: "right" }}>5</td>
                      <td style={{ textAlign: "right" }}>₹10.9 L</td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <div style={{ flex: "1" }}>
                            <div style={{ height: "6px", borderRadius: "999px", background: "#F1EEE9", overflow: "hidden" }}>
                              <div style={{ width: "87%", height: "100%", background: "#141414", borderRadius: "999px" }} />
                            </div>
                          </div>
                          <span style={{ fontSize: "12px" }}>87%</span>
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
                          <span style={{ width: "30px", height: "30px", flex: "none", borderRadius: "50%", background: "#EDE6DC", color: "#5A4A36", display: "grid", placeItems: "center", fontSize: "10.2px", fontWeight: "600" }}>MJ</span>
                          Mehul J.
                        </span>
                      </th>
                      <td style={{ textAlign: "right" }}>112</td>
                      <td style={{ textAlign: "right" }}>12</td>
                      <td style={{ textAlign: "right" }}>11</td>
                      <td style={{ textAlign: "right" }}>4</td>
                      <td style={{ textAlign: "right" }}>₹7.5 L</td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <div style={{ flex: "1" }}>
                            <div style={{ height: "6px", borderRadius: "999px", background: "#F1EEE9", overflow: "hidden" }}>
                              <div style={{ width: "60%", height: "100%", background: "#141414", borderRadius: "999px" }} />
                            </div>
                          </div>
                          <span style={{ fontSize: "12px" }}>60%</span>
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
                          <span style={{ width: "30px", height: "30px", flex: "none", borderRadius: "50%", background: "#141414", display: "grid", placeItems: "center" }}>
                            <svg width="16" height="16" viewBox="0 0 28 28" aria-hidden="true">
                              <path d="M9 6l10 8-10 8" fill="none" stroke="#FF4D31" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                          </span>
                          AI agent
                        </span>
                      </th>
                      <td style={{ textAlign: "right" }}>76</td>
                      <td style={{ textAlign: "right" }}>5</td>
                      <td style={{ textAlign: "right" }}>—</td>
                      <td style={{ textAlign: "right" }}>—</td>
                      <td style={{ textAlign: "right" }}>—</td>
                      <td>
                        <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Hands hot leads to the team</span>
                      </td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr>
                      <td style={{ fontWeight: "600" }}>Team</td>
                      <td style={{ fontWeight: "600", textAlign: "right" }}>286</td>
                      <td style={{ fontWeight: "600", textAlign: "right" }}>31</td>
                      <td style={{ fontWeight: "600", textAlign: "right" }}>23</td>
                      <td style={{ fontWeight: "600", textAlign: "right" }}>9</td>
                      <td style={{ fontWeight: "600", textAlign: "right" }}>₹18.4 L</td>
                      <td style={{ fontWeight: "600" }}>
                        <br />
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(420px, 100%), 1fr))", gap: "16px", alignItems: "start" }}>
            <section aria-labelledby="overview-h49" style={{ display: "flex", flexDirection: "column", gap: "6px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <h2 id="overview-h49" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Closing this week</h2>
                <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>Chance to win</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "12px 0" }}>
                <span style={{ flex: "none", display: "flex" }}>
                  <span style={{ width: "36px", height: "36px", flex: "none", borderRadius: "50%", background: "#E4F2EA", color: "#1B6B43", display: "grid", placeItems: "center", fontSize: "12.2px", fontWeight: "600" }}>SD</span>
                </span>
                <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "500" }}>Desai Mart · ₹3.4 L</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Negotiation · wants 5% off · meeting today 4:30</span>
                </div>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>80%</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "12px 0", borderTop: "1px solid #EEEBE6" }}>
                <span style={{ flex: "none", display: "flex" }}>
                  <span style={{ width: "36px", height: "36px", flex: "none", borderRadius: "50%", background: "#FFD9CF", color: "#8A2412", display: "grid", placeItems: "center", fontSize: "12.2px", fontWeight: "600" }}>HJ</span>
                </span>
                <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "500" }}>Joshi Gifts · ₹1.46 L</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Quote waiting for your approval · call at 3:00</span>
                </div>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>70%</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "12px 0", borderTop: "1px solid #EEEBE6" }}>
                <span style={{ flex: "none", display: "flex" }}>
                  <span style={{ width: "36px", height: "36px", flex: "none", borderRadius: "50%", background: "#EDE6DC", color: "#5A4A36", display: "grid", placeItems: "center", fontSize: "12.2px", fontWeight: "600" }}>AH</span>
                </span>
                <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "500" }}>Ananya Hotels · ₹85k / mo</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Quote viewed 3 times · follow up tomorrow</span>
                </div>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>50%</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "12px 0", borderTop: "1px solid #EEEBE6" }}>
                <span style={{ flex: "none", display: "flex" }}>
                  <span style={{ width: "36px", height: "36px", flex: "none", borderRadius: "50%", background: "#E3EDF7", color: "#1F5785", display: "grid", placeItems: "center", fontSize: "12.2px", fontWeight: "600" }}>RK</span>
                </span>
                <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "500" }}>RK Traders · ₹6 L / yr</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Needs dealer margin sheet (2 days late)</span>
                </div>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>40%</span>
              </div>
            </section>
            <section aria-labelledby="overview-h50" style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <h2 id="overview-h50" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Why deals were lost</h2>
                <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>This month</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ display: "grid", gridTemplateColumns: "150px 1fr 40px", alignItems: "center", gap: "12px", fontSize: "13.5px" }}>
                  <span>Price too high</span>
                  <div style={{ height: "10px", background: "#F1EEE9", borderRadius: "999px" }}>
                    <div style={{ width: "100%", minWidth: "6px", height: "100%", background: "#141414", borderRadius: "999px" }} />
                  </div>
                  <span style={{ textAlign: "right" }}>
                    <strong style={{ fontWeight: "600" }}>9</strong>
                  </span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "150px 1fr 40px", alignItems: "center", gap: "12px", fontSize: "13.5px" }}>
                  <span>No reply after quote</span>
                  <div style={{ height: "10px", background: "#F1EEE9", borderRadius: "999px" }}>
                    <div style={{ width: "77.8%", minWidth: "6px", height: "100%", background: "#141414", borderRadius: "999px" }} />
                  </div>
                  <span style={{ textAlign: "right" }}>
                    <strong style={{ fontWeight: "600" }}>7</strong>
                  </span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "150px 1fr 40px", alignItems: "center", gap: "12px", fontSize: "13.5px" }}>
                  <span>Bought elsewhere</span>
                  <div style={{ height: "10px", background: "#F1EEE9", borderRadius: "999px" }}>
                    <div style={{ width: "55.6%", minWidth: "6px", height: "100%", background: "#141414", borderRadius: "999px" }} />
                  </div>
                  <span style={{ textAlign: "right" }}>
                    <strong style={{ fontWeight: "600" }}>5</strong>
                  </span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "150px 1fr 40px", alignItems: "center", gap: "12px", fontSize: "13.5px" }}>
                  <span>Not the right time</span>
                  <div style={{ height: "10px", background: "#F1EEE9", borderRadius: "999px" }}>
                    <div style={{ width: "33.3%", minWidth: "6px", height: "100%", background: "#141414", borderRadius: "999px" }} />
                  </div>
                  <span style={{ textAlign: "right" }}>
                    <strong style={{ fontWeight: "600" }}>3</strong>
                  </span>
                </div>
              </div>
              <p style={{ margin: "0", fontSize: "12.5px", color: "#5F5B55" }}>
                24 deals lost this month. Reasons are picked when a deal is closed as lost.
              </p>
            </section>
          </div>
        </div>
      </div>
    </Mock>
  );
}
