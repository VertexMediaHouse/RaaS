// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function PurchaseOrders() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Inventory</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Purchase orders</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Raised automatically when stock runs low. You approve; the supplier gets it on WhatsApp or email.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              New purchase order
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Status</span>
              {" All"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Supplier</span>
              {" All"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <span style={{ marginLeft: "auto", fontSize: "13px", color: "#5F5B55" }}>₹4.4 L in open orders</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 360px", gap: "16px", alignItems: "start" }}>
            <section aria-labelledby="purchaseorders-h42" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
                <h2 id="purchaseorders-h42" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Purchase orders</h2>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="t" style={{ minWidth: "860px" }}>
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: "13%" }}>PO</th>
                      <th scope="col" style={{ width: "22%" }}>Supplier</th>
                      <th scope="col" style={{ width: "20%" }}>Items</th>
                      <th scope="col" style={{ width: "13%", textAlign: "right" }}>Amount</th>
                      <th scope="col" style={{ width: "12%" }}>Expected</th>
                      <th scope="col" style={{ width: "20%" }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>PO-2026-091</span>
                      </th>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Steelcraft Industries</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Rajkot</span>
                        </div>
                      </td>
                      <td>Steel bottle 750 ml × 600</td>
                      <td style={{ textAlign: "right" }}>₹1,86,000</td>
                      <td>22 Dec</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>To approve</span>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>PO-2026-090</span>
                      </th>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Glassline Pvt Ltd</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Vadodara</span>
                        </div>
                      </td>
                      <td>Glass jar set × 300</td>
                      <td style={{ textAlign: "right" }}>₹96,000</td>
                      <td>24 Dec</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>To approve</span>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>PO-2026-089</span>
                      </th>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>PackRight Solutions</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Ahmedabad</span>
                        </div>
                      </td>
                      <td>Cartons 5-ply × 2,000</td>
                      <td style={{ textAlign: "right" }}>₹38,000</td>
                      <td>18 Dec</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Sent</span>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>PO-2026-088</span>
                      </th>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Steelcraft Industries</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Rajkot</span>
                        </div>
                      </td>
                      <td>Steel bottle 750 ml × 600</td>
                      <td style={{ textAlign: "right" }}>₹1,86,000</td>
                      <td>10 Dec</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Received</span>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>PO-2026-086</span>
                      </th>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>ThermoCo</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Mumbai</span>
                        </div>
                      </td>
                      <td>Vacuum flask 1 L × 200</td>
                      <td style={{ textAlign: "right" }}>₹1,24,000</td>
                      <td>9 Dec</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>120 of 200 in</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
            <section aria-labelledby="purchaseorders-h41" style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <h2 id="purchaseorders-h41" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>PO-2026-091</h2>
                <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Waiting for you</span>
                </div>
              </div>
              <dl style={{ margin: "0", display: "grid", gridTemplateColumns: "auto 1fr", gap: "10px 14px", fontSize: "13px" }}>
                <dt style={{ color: "#5F5B55" }}>Supplier</dt>
                <dd style={{ margin: "0" }}>Steelcraft Industries</dd>
                <dt style={{ color: "#5F5B55" }}>Item</dt>
                <dd style={{ margin: "0" }}>Steel bottle 750 ml × 600</dd>
                <dt style={{ color: "#5F5B55" }}>Rate</dt>
                <dd style={{ margin: "0" }}>₹310 incl. GST · same as last order</dd>
                <dt style={{ color: "#5F5B55" }}>Why now</dt>
                <dd style={{ margin: "0" }}>40 left, sells 25 a day, supplier needs 6 days</dd>
                <dt style={{ color: "#5F5B55" }}>Raised by</dt>
                <dd style={{ margin: "0" }}>RaaS · low-stock rule</dd>
              </dl>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Edit</button>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Approve and send</button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </Mock>
  );
}
