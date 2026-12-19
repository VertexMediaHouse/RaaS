// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function Employees() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>HR</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Employees</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>Records, documents and contact details for your whole team.</p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
              </svg>
              Payroll sync
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Add employee
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", gap: "16px", alignItems: "start" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Team</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>18</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>3 departments</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Present today</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>15</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>checked in on the app</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>On leave</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>2</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>Ritu D., Kunal T.</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Late today</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>1</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>Sameer M. · 9:48 AM</span>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Department</span>
              {" All"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Status</span>
              {" Active"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <span style={{ marginLeft: "auto", fontSize: "13px", color: "#5F5B55" }}>18 employees</span>
          </div>
          <section aria-labelledby="employees-h30" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
              <h2 id="employees-h30" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Employees</h2>
              <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />
                  </svg>
                  Export
                </button>
              </div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="t" style={{ minWidth: "900px" }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: "22%" }}>Name</th>
                    <th scope="col" style={{ width: "17%" }}>Role</th>
                    <th scope="col" style={{ width: "13%" }}>Department</th>
                    <th scope="col" style={{ width: "15%" }}>Phone</th>
                    <th scope="col" style={{ width: "12%" }}>Joined</th>
                    <th scope="col" style={{ width: "11%" }}>Today</th>
                    <th scope="col" style={{ width: "10%", textAlign: "right" }} />
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Priya Shah</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>priya@novaenterprises.in</span>
                      </div>
                    </th>
                    <td>Sales manager</td>
                    <td>Sales</td>
                    <td>+91 98790 •••21</td>
                    <td>Apr 2023</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Present</span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>View</button>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Mehul Joshi</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>mehul@novaenterprises.in</span>
                      </div>
                    </th>
                    <td>Sales executive</td>
                    <td>Sales</td>
                    <td>+91 99250 •••84</td>
                    <td>Jan 2025</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Field visit</span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>View</button>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Ritu Desai</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>ritu@novaenterprises.in</span>
                      </div>
                    </th>
                    <td>{"Marketing & orders"}</td>
                    <td>Sales</td>
                    <td>+91 97140 •••09</td>
                    <td>Aug 2024</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>On leave</span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>View</button>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Anil Kothari</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>anil@novaenterprises.in</span>
                      </div>
                    </th>
                    <td>Accounts</td>
                    <td>Accounts</td>
                    <td>+91 98250 •••63</td>
                    <td>Jun 2022</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Present</span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>View</button>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Sameer Malek</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>—</span>
                      </div>
                    </th>
                    <td>Godown in-charge</td>
                    <td>Warehouse</td>
                    <td>+91 90990 •••77</td>
                    <td>Mar 2023</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Late · 9:48</span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>View</button>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Kunal Thakkar</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>—</span>
                      </div>
                    </th>
                    <td>Delivery</td>
                    <td>Warehouse</td>
                    <td>+91 96620 •••35</td>
                    <td>Oct 2025</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>On leave</span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>View</button>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Jignesh Patel</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>—</span>
                      </div>
                    </th>
                    <td>Packing</td>
                    <td>Warehouse</td>
                    <td>+91 95120 •••48</td>
                    <td>Feb 2026</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Present</span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>View</button>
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
