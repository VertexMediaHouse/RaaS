// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function Attendance() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>HR</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>{"Attendance & leave"}</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Staff check in from the app with a selfie and location. Leave is approved in one tap.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />
              </svg>
              Download month
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
            <div role="group" aria-label="Range" style={{ display: "flex", padding: "3px", border: "1px solid #E2DED7", borderRadius: "10px", background: "#FFFFFF" }}>
              <button aria-pressed="true" style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "#141414", fontFamily: "inherit", fontSize: "13px", fontWeight: "500", color: "#FFFFFF", cursor: "pointer" }}>Today</button>
              <button style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "transparent", fontFamily: "inherit", fontSize: "13px", color: "#5F5B55", cursor: "pointer" }}>This week</button>
              <button style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "transparent", fontFamily: "inherit", fontSize: "13px", color: "#5F5B55", cursor: "pointer" }}>This month</button>
            </div>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Department</span>
              {" All"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <span style={{ marginLeft: "auto", fontSize: "13px", color: "#5F5B55" }}>15 present · 1 late · 2 on leave</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 360px", gap: "16px", alignItems: "start" }}>
            <section aria-labelledby="attendance-h33" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
                <h2 id="attendance-h33" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Attendance · Tue 16 Dec</h2>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="t" style={{ minWidth: "760px" }}>
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: "26%" }}>Employee</th>
                      <th scope="col" style={{ width: "13%" }}>Check in</th>
                      <th scope="col" style={{ width: "13%" }}>Check out</th>
                      <th scope="col" style={{ width: "22%" }}>Where</th>
                      <th scope="col" style={{ width: "14%" }}>Status</th>
                      <th scope="col" style={{ width: "12%", textAlign: "right" }}>Hours</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Priya Shah</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Sales</span>
                        </div>
                      </th>
                      <td>9:28 AM</td>
                      <td>—</td>
                      <td>Office · selfie ✓</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Present</span>
                      </td>
                      <td style={{ textAlign: "right" }}>2 h 32 m</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Mehul Joshi</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Sales</span>
                        </div>
                      </th>
                      <td>9:35 AM</td>
                      <td>—</td>
                      <td>Field · Maninagar</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Field visit</span>
                      </td>
                      <td style={{ textAlign: "right" }}>2 h 25 m</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Anil Kothari</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Accounts</span>
                        </div>
                      </th>
                      <td>9:30 AM</td>
                      <td>—</td>
                      <td>Office · selfie ✓</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Present</span>
                      </td>
                      <td style={{ textAlign: "right" }}>2 h 30 m</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Sameer Malek</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Warehouse</span>
                        </div>
                      </th>
                      <td>9:48 AM</td>
                      <td>—</td>
                      <td>Godown 1 · selfie ✓</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Late</span>
                      </td>
                      <td style={{ textAlign: "right" }}>2 h 12 m</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Jignesh Patel</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Warehouse</span>
                        </div>
                      </th>
                      <td>9:21 AM</td>
                      <td>—</td>
                      <td>Godown 1 · selfie ✓</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Present</span>
                      </td>
                      <td style={{ textAlign: "right" }}>2 h 39 m</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Ritu Desai</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Sales</span>
                        </div>
                      </th>
                      <td>—</td>
                      <td>—</td>
                      <td>—</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>On leave</span>
                      </td>
                      <td style={{ textAlign: "right" }}>—</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <section aria-labelledby="attendance-h31" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                  <h2 id="attendance-h31" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Leave requests</h2>
                  <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>2 waiting</div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "14px 0", borderTop: "1px solid #EEEBE6" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ width: "32px", height: "32px", flex: "none", borderRadius: "50%", background: "#F1EEE9", color: "#4A4641", display: "grid", placeItems: "center", fontSize: "10.9px", fontWeight: "600" }}>JP</span>
                    <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
                      <span style={{ fontSize: "14px", fontWeight: "600" }}>Jignesh Patel</span>
                      <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Casual leave · 22–23 Dec</span>
                    </div>
                  </div>
                  <span style={{ fontSize: "13px", color: "#2E2C29" }}>Family function in Mehsana.</span>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                    <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Reject</button>
                    <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Approve</button>
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "14px 0", borderTop: "1px solid #EEEBE6" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ width: "32px", height: "32px", flex: "none", borderRadius: "50%", background: "#EDE6DC", color: "#5A4A36", display: "grid", placeItems: "center", fontSize: "10.9px", fontWeight: "600" }}>MJ</span>
                    <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
                      <span style={{ fontSize: "14px", fontWeight: "600" }}>Mehul Joshi</span>
                      <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Half day · 19 Dec, afternoon</span>
                    </div>
                  </div>
                  <span style={{ fontSize: "13px", color: "#2E2C29" }}>Bank work.</span>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                    <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Reject</button>
                    <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Approve</button>
                  </div>
                </div>
              </section>
              <section aria-labelledby="attendance-h32" style={{ display: "flex", flexDirection: "column", gap: "4px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                  <h2 id="attendance-h32" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Holidays</h2>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "9px 0" }}>
                  <span style={{ flex: "none", display: "flex" }}>
                    <span style={{ width: "40px", fontWeight: "600" }}>25 Dec</span>
                  </span>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>Christmas</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Thursday</span>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "9px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", display: "flex" }}>
                    <span style={{ width: "40px", fontWeight: "600" }}>14 Jan</span>
                  </span>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>Makar Sankranti</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Wednesday</span>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "9px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", display: "flex" }}>
                    <span style={{ width: "40px", fontWeight: "600" }}>26 Jan</span>
                  </span>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>Republic Day</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Monday</span>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </Mock>
  );
}
