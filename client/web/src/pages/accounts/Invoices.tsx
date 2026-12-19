// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function Invoices() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Accounts</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Invoices</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              GST invoices with a payment link. Each one is pushed to Tally automatically.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
              </svg>
              Settings
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              New invoice
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", gap: "16px", alignItems: "start" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Invoiced this month</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>
                ₹21.8
                <span style={{ fontSize: "18px", fontWeight: "500", color: "#5F5B55" }}>{" L"}</span>
              </span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>34 invoices</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Paid</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>
                ₹12.2
                <span style={{ fontSize: "18px", fontWeight: "500", color: "#5F5B55" }}>{" L"}</span>
              </span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>19 invoices</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Unpaid</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>
                ₹9.6
                <span style={{ fontSize: "18px", fontWeight: "500", color: "#5F5B55" }}>{" L"}</span>
              </span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FDE7E2", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>3 overdue</span>
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>GST collected</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>
                ₹3.3
                <span style={{ fontSize: "18px", fontWeight: "500", color: "#5F5B55" }}>{" L"}</span>
              </span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>output tax</span>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Status</span>
              {" All"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Client</span>
              {" All"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Date</span>
              {" This month"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <span style={{ marginLeft: "auto", fontSize: "13px", color: "#5F5B55" }}>Payment link added to every invoice</span>
          </div>
          <section aria-labelledby="invoices-h37" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
              <h2 id="invoices-h37" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Invoices</h2>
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
              <table className="t" style={{ minWidth: "980px" }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: "13%" }}>Invoice</th>
                    <th scope="col" style={{ width: "19%" }}>Client</th>
                    <th scope="col" style={{ width: "10%" }}>Date</th>
                    <th scope="col" style={{ width: "12%", textAlign: "right" }}>Taxable</th>
                    <th scope="col" style={{ width: "10%", textAlign: "right" }}>GST</th>
                    <th scope="col" style={{ width: "12%", textAlign: "right" }}>Total</th>
                    <th scope="col" style={{ width: "12%" }}>Status</th>
                    <th scope="col" style={{ width: "12%" }}>Tally</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>INV-2026-365</th>
                    <td>Joshi Gifts</td>
                    <td>16 Dec</td>
                    <td style={{ textAlign: "right" }}>₹61,864</td>
                    <td style={{ textAlign: "right" }}>₹11,136</td>
                    <td style={{ textAlign: "right" }}>₹73,000</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Advance</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Synced</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>INV-2026-364</th>
                    <td>Kavya Exports</td>
                    <td>14 Dec</td>
                    <td style={{ textAlign: "right" }}>₹3,55,932</td>
                    <td style={{ textAlign: "right" }}>₹64,068</td>
                    <td style={{ textAlign: "right" }}>₹4,20,000</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Part paid</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Synced</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>INV-2026-363</th>
                    <td>Desai Mart</td>
                    <td>14 Dec</td>
                    <td style={{ textAlign: "right" }}>₹52,881</td>
                    <td style={{ textAlign: "right" }}>₹9,519</td>
                    <td style={{ textAlign: "right" }}>₹62,400</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Sent</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Synced</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>INV-2026-361</th>
                    <td>Kavya Exports</td>
                    <td>8 Dec</td>
                    <td style={{ textAlign: "right" }}>₹1,77,966</td>
                    <td style={{ textAlign: "right" }}>₹32,034</td>
                    <td style={{ textAlign: "right" }}>₹2,10,000</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Sent</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Synced</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>INV-2026-355</th>
                    <td>Rao Kitchenware</td>
                    <td>2 Dec</td>
                    <td style={{ textAlign: "right" }}>₹49,153</td>
                    <td style={{ textAlign: "right" }}>₹8,847</td>
                    <td style={{ textAlign: "right" }}>₹58,000</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FDE7E2", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Overdue</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Synced</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>INV-2026-351</th>
                    <td>Ghanshyam Stores</td>
                    <td>20 Nov</td>
                    <td style={{ textAlign: "right" }}>₹2,03,390</td>
                    <td style={{ textAlign: "right" }}>₹36,610</td>
                    <td style={{ textAlign: "right" }}>₹2,40,000</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FDE7E2", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Overdue</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Synced</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>INV-2026-342</th>
                    <td>Shah Retail</td>
                    <td>10 Nov</td>
                    <td style={{ textAlign: "right" }}>₹1,56,780</td>
                    <td style={{ textAlign: "right" }}>₹28,220</td>
                    <td style={{ textAlign: "right" }}>₹1,85,000</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FDE7E2", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Overdue</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Synced</span>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row" style={{ fontWeight: "500" }}>INV-2026-339</th>
                    <td>Ghanshyam Stores</td>
                    <td>6 Nov</td>
                    <td style={{ textAlign: "right" }}>₹96,610</td>
                    <td style={{ textAlign: "right" }}>₹17,390</td>
                    <td style={{ textAlign: "right" }}>₹1,14,000</td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Paid</span>
                    </td>
                    <td>
                      <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Synced</span>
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
