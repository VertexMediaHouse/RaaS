// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function Stock() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Inventory</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Stock</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Live stock across godowns. You get an alert before an item runs out.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 8l8-4 8 4v8l-8 4-8-4z" />
                <path d="M4 8l8 4 8-4M12 12v8" />
              </svg>
              Stock in / out
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Add item
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", gap: "16px", alignItems: "start" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Items</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>148</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>2 godowns</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Stock value</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>
                ₹38.4
                <span style={{ fontSize: "18px", fontWeight: "500", color: "#5F5B55" }}>{" L"}</span>
              </span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>at cost</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Low stock</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>6</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>reorder</span>
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Out of stock</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>1</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FDE7E2", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Glass jar set</span>
              </span>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Godown</span>
              {" All"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Category</span>
              {" All"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Status</span>
              {" All"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <span style={{ marginLeft: "auto", fontSize: "13px", color: "#5F5B55" }}>Synced with Tally stock · 12 min ago</span>
          </div>
          <section aria-labelledby="stock-h40" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
              <h2 id="stock-h40" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Stock</h2>
              <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Stock count</button>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />
                    </svg>
                    Export
                  </button>
                </div>
              </div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table className="t" style={{ minWidth: "960px" }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: "24%" }}>Item</th>
                    <th scope="col" style={{ width: "11%" }}>SKU</th>
                    <th scope="col" style={{ width: "11%" }}>Godown</th>
                    <th scope="col" style={{ width: "10%", textAlign: "right" }}>In stock</th>
                    <th scope="col" style={{ width: "16%" }}>Level</th>
                    <th scope="col" style={{ width: "10%", textAlign: "right" }}>Sells / day</th>
                    <th scope="col" style={{ width: "18%" }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Steel bottle 750 ml</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Silver, black, blue</span>
                      </div>
                    </th>
                    <td>NB-750</td>
                    <td>Godown 1</td>
                    <td style={{ textAlign: "right" }}>40</td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: "5px", minWidth: "120px" }}>
                        <div style={{ height: "6px", borderRadius: "999px", background: "#F1EEE9", overflow: "hidden" }}>
                          <div style={{ width: "7%", height: "100%", background: "#C2361D", borderRadius: "999px" }} />
                        </div>
                        <span style={{ fontSize: "11.5px", color: "#6E6963" }}>Reorder at 150</span>
                      </div>
                    </td>
                    <td style={{ textAlign: "right" }}>25</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FDE7E2", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Low · 2 days left</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Glass jar set (3)</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>500 ml each</span>
                      </div>
                    </th>
                    <td>NG-J3</td>
                    <td>Godown 2</td>
                    <td style={{ textAlign: "right" }}>0</td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: "5px", minWidth: "120px" }}>
                        <div style={{ height: "6px", borderRadius: "999px", background: "#F1EEE9", overflow: "hidden" }}>
                          <div style={{ width: "0%", height: "100%", background: "#C2361D", borderRadius: "999px" }} />
                        </div>
                        <span style={{ fontSize: "11.5px", color: "#6E6963" }}>Reorder at 60</span>
                      </div>
                    </td>
                    <td style={{ textAlign: "right" }}>8</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FDE7E2", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Out of stock</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Vacuum flask 1 L</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>4 colours</span>
                      </div>
                    </th>
                    <td>NF-1000</td>
                    <td>Godown 1</td>
                    <td style={{ textAlign: "right" }}>96</td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: "5px", minWidth: "120px" }}>
                        <div style={{ height: "6px", borderRadius: "999px", background: "#F1EEE9", overflow: "hidden" }}>
                          <div style={{ width: "24%", height: "100%", background: "#C2361D", borderRadius: "999px" }} />
                        </div>
                        <span style={{ fontSize: "11.5px", color: "#6E6963" }}>Reorder at 120</span>
                      </div>
                    </td>
                    <td style={{ textAlign: "right" }}>11</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Low</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Non-stick pan 24 cm</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Induction base</span>
                      </div>
                    </th>
                    <td>NP-24</td>
                    <td>Godown 2</td>
                    <td style={{ textAlign: "right" }}>214</td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: "5px", minWidth: "120px" }}>
                        <div style={{ height: "6px", borderRadius: "999px", background: "#F1EEE9", overflow: "hidden" }}>
                          <div style={{ width: "54%", height: "100%", background: "#141414", borderRadius: "999px" }} />
                        </div>
                        <span style={{ fontSize: "11.5px", color: "#6E6963" }}>Reorder at 100</span>
                      </div>
                    </td>
                    <td style={{ textAlign: "right" }}>9</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>OK</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Lunch box 3-tier</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Steel</span>
                      </div>
                    </th>
                    <td>NL-3T</td>
                    <td>Godown 1</td>
                    <td style={{ textAlign: "right" }}>388</td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: "5px", minWidth: "120px" }}>
                        <div style={{ height: "6px", borderRadius: "999px", background: "#F1EEE9", overflow: "hidden" }}>
                          <div style={{ width: "78%", height: "100%", background: "#141414", borderRadius: "999px" }} />
                        </div>
                        <span style={{ fontSize: "11.5px", color: "#6E6963" }}>Reorder at 120</span>
                      </div>
                    </td>
                    <td style={{ textAlign: "right" }}>14</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>OK</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span>Kitchen rack 2-tier</span>
                        <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Powder coated</span>
                      </div>
                    </th>
                    <td>NR-2T</td>
                    <td>Godown 2</td>
                    <td style={{ textAlign: "right" }}>62</td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: "5px", minWidth: "120px" }}>
                        <div style={{ height: "6px", borderRadius: "999px", background: "#F1EEE9", overflow: "hidden" }}>
                          <div style={{ width: "31%", height: "100%", background: "#141414", borderRadius: "999px" }} />
                        </div>
                        <span style={{ fontSize: "11.5px", color: "#6E6963" }}>Reorder at 40</span>
                      </div>
                    </td>
                    <td style={{ textAlign: "right" }}>3</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>OK</span>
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
