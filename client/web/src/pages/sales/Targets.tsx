// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function Targets() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Sales</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Targets</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Monthly targets for revenue and the daily work that gets there.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <div role="group" aria-label="Period" style={{ display: "flex", padding: "3px", border: "1px solid #E2DED7", borderRadius: "10px", background: "#FFFFFF" }}>
              <button aria-pressed="true" style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "#141414", fontFamily: "inherit", fontSize: "13px", fontWeight: "500", color: "#FFFFFF", cursor: "pointer" }}>December</button>
              <button style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "transparent", fontFamily: "inherit", fontSize: "13px", color: "#5F5B55", cursor: "pointer" }}>Quarter</button>
            </div>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Set targets
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 320px", gap: "16px", alignItems: "start" }}>
            <section aria-labelledby="targets-h59" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
                <h2 id="targets-h59" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>December targets</h2>
                <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Set targets</button>
                </div>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="t" style={{ minWidth: "860px" }}>
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: "18%" }}>Salesperson</th>
                      <th scope="col" style={{ width: "22%" }}>Revenue</th>
                      <th scope="col" style={{ width: "20%" }}>Meetings</th>
                      <th scope="col" style={{ width: "20%" }}>Calls per day</th>
                      <th scope="col" style={{ width: "20%" }}>Follow-ups on time</th>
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
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>₹10.9 L of ₹12.5 L</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: "120px" }}>
                              <div style={{ flex: "1" }}>
                                <div style={{ height: "6px", borderRadius: "999px", background: "#F1EEE9", overflow: "hidden" }}>
                                  <div style={{ width: "87%", height: "100%", background: "#141414", borderRadius: "999px" }} />
                                </div>
                              </div>
                              <span style={{ fontSize: "12px" }}>87%</span>
                            </div>
                          </span>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>14 of 18</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: "120px" }}>
                              <div style={{ flex: "1" }}>
                                <div style={{ height: "6px", borderRadius: "999px", background: "#F1EEE9", overflow: "hidden" }}>
                                  <div style={{ width: "78%", height: "100%", background: "#141414", borderRadius: "999px" }} />
                                </div>
                              </div>
                              <span style={{ fontSize: "12px" }}>78%</span>
                            </div>
                          </span>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>31 avg · target 30</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: "120px" }}>
                              <div style={{ flex: "1" }}>
                                <div style={{ height: "6px", borderRadius: "999px", background: "#F1EEE9", overflow: "hidden" }}>
                                  <div style={{ width: "100%", height: "100%", background: "#141414", borderRadius: "999px" }} />
                                </div>
                              </div>
                              <span style={{ fontSize: "12px" }}>103%</span>
                            </div>
                          </span>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>94%</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: "120px" }}>
                              <div style={{ flex: "1" }}>
                                <div style={{ height: "6px", borderRadius: "999px", background: "#F1EEE9", overflow: "hidden" }}>
                                  <div style={{ width: "94%", height: "100%", background: "#141414", borderRadius: "999px" }} />
                                </div>
                              </div>
                              <span style={{ fontSize: "12px" }}>94%</span>
                            </div>
                          </span>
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
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>₹7.5 L of ₹12.5 L</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: "120px" }}>
                              <div style={{ flex: "1" }}>
                                <div style={{ height: "6px", borderRadius: "999px", background: "#F1EEE9", overflow: "hidden" }}>
                                  <div style={{ width: "60%", height: "100%", background: "#141414", borderRadius: "999px" }} />
                                </div>
                              </div>
                              <span style={{ fontSize: "12px" }}>60%</span>
                            </div>
                          </span>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>12 of 18</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: "120px" }}>
                              <div style={{ flex: "1" }}>
                                <div style={{ height: "6px", borderRadius: "999px", background: "#F1EEE9", overflow: "hidden" }}>
                                  <div style={{ width: "67%", height: "100%", background: "#141414", borderRadius: "999px" }} />
                                </div>
                              </div>
                              <span style={{ fontSize: "12px" }}>67%</span>
                            </div>
                          </span>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>24 avg · target 30</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: "120px" }}>
                              <div style={{ flex: "1" }}>
                                <div style={{ height: "6px", borderRadius: "999px", background: "#F1EEE9", overflow: "hidden" }}>
                                  <div style={{ width: "80%", height: "100%", background: "#141414", borderRadius: "999px" }} />
                                </div>
                              </div>
                              <span style={{ fontSize: "12px" }}>80%</span>
                            </div>
                          </span>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>81%</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: "120px" }}>
                              <div style={{ flex: "1" }}>
                                <div style={{ height: "6px", borderRadius: "999px", background: "#F1EEE9", overflow: "hidden" }}>
                                  <div style={{ width: "81%", height: "100%", background: "#141414", borderRadius: "999px" }} />
                                </div>
                              </div>
                              <span style={{ fontSize: "12px" }}>81%</span>
                            </div>
                          </span>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
            <section aria-labelledby="targets-h58" style={{ display: "flex", flexDirection: "column", gap: "4px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <h2 id="targets-h58" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Incentive this month</h2>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 0" }}>
                <span style={{ flex: "none", display: "flex" }}>
                  <span style={{ width: "32px", height: "32px", flex: "none", borderRadius: "50%", background: "#E3EDF7", color: "#1F5785", display: "grid", placeItems: "center", fontSize: "10.9px", fontWeight: "600" }}>PS</span>
                </span>
                <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "500" }}>Priya S.</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>1% of revenue above ₹10 L</span>
                </div>
                <span style={{ fontSize: "16px", fontWeight: "600" }}>₹9,000</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 0", borderTop: "1px solid #EEEBE6" }}>
                <span style={{ flex: "none", display: "flex" }}>
                  <span style={{ width: "32px", height: "32px", flex: "none", borderRadius: "50%", background: "#EDE6DC", color: "#5A4A36", display: "grid", placeItems: "center", fontSize: "10.9px", fontWeight: "600" }}>MJ</span>
                </span>
                <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "500" }}>Mehul J.</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Starts above ₹10 L</span>
                </div>
                <span style={{ fontSize: "16px", fontWeight: "600" }}>₹0</span>
              </div>
              <p style={{ margin: "8px 0 0", fontSize: "12.5px", color: "#5F5B55" }}>Rule set by you · paid with salary through payroll sync.</p>
            </section>
          </div>
          <section aria-labelledby="targets-h57" style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
              <h2 id="targets-h57" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Target vs achieved</h2>
              <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>Last 6 months</div>
            </div>
            <div style={{ display: "flex", gap: "6px", paddingTop: "6px" }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", flex: "1" }}>
                <div style={{ height: "170px", display: "flex", alignItems: "flex-end", gap: "4px" }}>
                  <div style={{ width: "18px", height: "96px", borderRadius: "4px 4px 0 0", background: "#E2DED7" }} />
                  <div style={{ width: "18px", height: "86px", borderRadius: "4px 4px 0 0", background: "#141414" }} />
                </div>
                <span style={{ fontSize: "12px", color: "#5F5B55" }}>Jul</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", flex: "1" }}>
                <div style={{ height: "170px", display: "flex", alignItems: "flex-end", gap: "4px" }}>
                  <div style={{ width: "18px", height: "106px", borderRadius: "4px 4px 0 0", background: "#E2DED7" }} />
                  <div style={{ width: "18px", height: "95px", borderRadius: "4px 4px 0 0", background: "#141414" }} />
                </div>
                <span style={{ fontSize: "12px", color: "#5F5B55" }}>Aug</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", flex: "1" }}>
                <div style={{ height: "170px", display: "flex", alignItems: "flex-end", gap: "4px" }}>
                  <div style={{ width: "18px", height: "106px", borderRadius: "4px 4px 0 0", background: "#E2DED7" }} />
                  <div style={{ width: "18px", height: "114px", borderRadius: "4px 4px 0 0", background: "#FF4D31" }} />
                </div>
                <span style={{ fontSize: "12px", color: "#5F5B55" }}>Sep</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", flex: "1" }}>
                <div style={{ height: "170px", display: "flex", alignItems: "flex-end", gap: "4px" }}>
                  <div style={{ width: "18px", height: "117px", borderRadius: "4px 4px 0 0", background: "#E2DED7" }} />
                  <div style={{ width: "18px", height: "131px", borderRadius: "4px 4px 0 0", background: "#FF4D31" }} />
                </div>
                <span style={{ fontSize: "12px", color: "#5F5B55" }}>Oct</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", flex: "1" }}>
                <div style={{ height: "170px", display: "flex", alignItems: "flex-end", gap: "4px" }}>
                  <div style={{ width: "18px", height: "133px", borderRadius: "4px 4px 0 0", background: "#E2DED7" }} />
                  <div style={{ width: "18px", height: "166px", borderRadius: "4px 4px 0 0", background: "#FF4D31" }} />
                </div>
                <span style={{ fontSize: "12px", color: "#5F5B55" }}>Nov</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", flex: "1" }}>
                <div style={{ height: "170px", display: "flex", alignItems: "flex-end", gap: "4px" }}>
                  <div style={{ width: "18px", height: "133px", borderRadius: "4px 4px 0 0", background: "#E2DED7" }} />
                  <div style={{ width: "18px", height: "98px", borderRadius: "4px 4px 0 0", background: "#141414" }} />
                </div>
                <span style={{ fontSize: "12px", color: "#5F5B55" }}>Dec*</span>
              </div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "16px", fontSize: "12.5px", color: "#5F5B55" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#E2DED7" }} />
                Target
              </span>
              <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#141414" }} />
                Achieved
              </span>
              <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#FF4D31" }} />
                Target beaten
              </span>
              <span>* December so far · ₹ lakh</span>
            </div>
          </section>
        </div>
      </div>
    </Mock>
  );
}
