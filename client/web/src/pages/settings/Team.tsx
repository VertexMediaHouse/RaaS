// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function Team() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Settings</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>{"Team & roles"}</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Give each person only the modules they need. Your CA gets view-only access to Accounts.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
              Audit log
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <section aria-labelledby="team-h46" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
              <h2 id="team-h46" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Users · 6 of 10 on your plan</h2>
              <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  Invite user
                </button>
              </div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="t" style={{ minWidth: "860px" }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: "26%" }}>User</th>
                    <th scope="col" style={{ width: "14%" }}>Role</th>
                    <th scope="col" style={{ width: "36%" }}>Modules</th>
                    <th scope="col" style={{ width: "12%" }}>Last active</th>
                    <th scope="col" style={{ width: "12%", textAlign: "right" }} />
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Rakesh Patel</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>rakesh@novaenterprises.in</span>
                      </div>
                    </th>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Owner</span>
                    </td>
                    <td>All modules</td>
                    <td>Now</td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Edit</button>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Priya Shah</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>priya@novaenterprises.in</span>
                      </div>
                    </th>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E6E4F7", color: "#3E3794", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Manager</span>
                    </td>
                    <td>Dashboard, Marketing, Sales, Tasks</td>
                    <td>5 min ago</td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Edit</button>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Mehul Joshi</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>mehul@novaenterprises.in</span>
                      </div>
                    </th>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Sales</span>
                    </td>
                    <td>Sales, Tasks</td>
                    <td>20 min ago</td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Edit</button>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Anil Kothari</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>anil@novaenterprises.in</span>
                      </div>
                    </th>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Accounts</span>
                    </td>
                    <td>Accounts, Inventory, Tasks</td>
                    <td>1 h ago</td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Edit</button>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Sameer Malek</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Phone login</span>
                      </div>
                    </th>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Warehouse</span>
                    </td>
                    <td>Inventory, Tasks, HR (self)</td>
                    <td>2 h ago</td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Edit</button>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Nirav Mehta (CA)</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>{"Mehta & Associates"}</span>
                      </div>
                    </th>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>CA</span>
                    </td>
                    <td>Accounts (view only)</td>
                    <td>4 Dec</td>
                    <td style={{ textAlign: "right" }}>
                      <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Edit</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
          <section aria-labelledby="team-h47" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
              <h2 id="team-h47" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>What each role can do</h2>
              <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>New role</button>
              </div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="t" style={{ minWidth: "640px" }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: "20%" }}>Module</th>
                    <th scope="col" style={{ width: "16%" }}>Manager</th>
                    <th scope="col" style={{ width: "16%" }}>Sales</th>
                    <th scope="col" style={{ width: "16%" }}>Accounts</th>
                    <th scope="col" style={{ width: "16%" }}>Warehouse</th>
                    <th scope="col" style={{ width: "16%" }}>CA</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>Dashboard</th>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Full</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Own only</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>View</span>
                    </td>
                    <td>
                      <span style={{ color: "#6E6963" }}>—</span>
                    </td>
                    <td>
                      <span style={{ color: "#6E6963" }}>—</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>Marketing</th>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Full</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>View</span>
                    </td>
                    <td>
                      <span style={{ color: "#6E6963" }}>—</span>
                    </td>
                    <td>
                      <span style={{ color: "#6E6963" }}>—</span>
                    </td>
                    <td>
                      <span style={{ color: "#6E6963" }}>—</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>Sales</th>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Full</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Own only</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>View</span>
                    </td>
                    <td>
                      <span style={{ color: "#6E6963" }}>—</span>
                    </td>
                    <td>
                      <span style={{ color: "#6E6963" }}>—</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>Accounts</th>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>View</span>
                    </td>
                    <td>
                      <span style={{ color: "#6E6963" }}>—</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Full</span>
                    </td>
                    <td>
                      <span style={{ color: "#6E6963" }}>—</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>View</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>Inventory</th>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>View</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>View</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Full</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Full</span>
                    </td>
                    <td>
                      <span style={{ color: "#6E6963" }}>—</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>HR</th>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>View</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Own only</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Own only</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Own only</span>
                    </td>
                    <td>
                      <span style={{ color: "#6E6963" }}>—</span>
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
