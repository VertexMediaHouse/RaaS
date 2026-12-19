// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function Quotes() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Sales</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Quotes</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Make a GST quote in a minute, send it on WhatsApp and see when it is opened.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 3h8l4 4v14H6z" />
                <path d="M14 3v4h4M9 12h6M9 16h6" />
              </svg>
              Price list
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              New quote
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", gap: "16px", alignItems: "start" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Sent this month</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>23</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>₹42.6 L total</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Accepted</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>9</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>₹14.2 L</span>
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Waiting for approval</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>3</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>₹4.8 L</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Viewed, no reply</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>6</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>follow-up on</span>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 440px", gap: "16px", alignItems: "start" }}>
            <section aria-labelledby="quotes-h25" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
                <h2 id="quotes-h25" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Quotes</h2>
                <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>
                  <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
                    <span style={{ color: "#6E6963" }}>Status</span>
                    {" All"}
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </button>
                </div>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="t" style={{ minWidth: "640px" }}>
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: "16%" }}>Quote</th>
                      <th scope="col" style={{ width: "22%" }}>Client</th>
                      <th scope="col" style={{ width: "15%", textAlign: "right" }}>Amount</th>
                      <th scope="col" style={{ width: "13%" }}>Valid till</th>
                      <th scope="col" style={{ width: "20%" }}>Status</th>
                      <th scope="col" style={{ width: "14%" }}>Owner</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>Q-2026-118</span>
                      </th>
                      <td>Joshi Gifts</td>
                      <td style={{ textAlign: "right" }}>₹1,46,000</td>
                      <td>23 Dec</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>To approve</span>
                      </td>
                      <td>Priya S.</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>Q-2026-117</span>
                      </th>
                      <td>Ananya Hotels</td>
                      <td style={{ textAlign: "right" }}>₹85,000 / mo</td>
                      <td>26 Dec</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E6E4F7", color: "#3E3794", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Viewed 3×</span>
                      </td>
                      <td>Priya S.</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>Q-2026-116</span>
                      </th>
                      <td>RK Traders</td>
                      <td style={{ textAlign: "right" }}>₹2,49,000</td>
                      <td>24 Dec</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>To approve</span>
                      </td>
                      <td>Mehul J.</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>Q-2026-115</span>
                      </th>
                      <td>Desai Mart</td>
                      <td style={{ textAlign: "right" }}>₹3,40,000</td>
                      <td>20 Dec</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#141414", color: "#FFFFFF", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>In negotiation</span>
                      </td>
                      <td>Priya S.</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>Q-2026-112</span>
                      </th>
                      <td>Kavya Exports</td>
                      <td style={{ textAlign: "right" }}>₹4,20,000</td>
                      <td>15 Dec</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Accepted</span>
                      </td>
                      <td>Mehul J.</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>Q-2026-109</span>
                      </th>
                      <td>Rao Kitchenware</td>
                      <td style={{ textAlign: "right" }}>₹72,000</td>
                      <td>12 Dec</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Expired</span>
                      </td>
                      <td>Mehul J.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
            <section aria-label="Quote preview" style={{ display: "flex", flexDirection: "column", gap: "18px", padding: "24px", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", fontWeight: "600" }}>
                    <svg width="16" height="16" viewBox="0 0 28 28" aria-hidden="true">
                      <path d="M9 6l10 8-10 8" fill="none" stroke="#FF4D31" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Nova Enterprises
                  </span>
                  <span style={{ fontSize: "12px", color: "#6E6963" }}>GSTIN 24ABCDE1234F1Z5 · Ahmedabad</span>
                </div>
                <div style={{ textAlign: "right", display: "flex", flexDirection: "column", gap: "4px" }}>
                  <span style={{ fontSize: "20px", fontWeight: "600" }}>Q-2026-118</span>
                  <span style={{ fontSize: "12px", color: "#6E6963" }}>16 Dec 2026 · valid till 23 Dec</span>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px", fontSize: "13px" }}>
                <span style={{ color: "#6E6963", fontSize: "12px" }}>For</span>
                <span style={{ fontWeight: "600" }}>Joshi Gifts · Hetal Joshi</span>
                <span style={{ color: "#5F5B55" }}>Navrangpura, Ahmedabad</span>
              </div>
              <div style={{ border: "1px solid #EEEBE6", borderRadius: "10px", overflow: "hidden" }}>
                <div style={{ overflowX: "auto" }}>
                  <table className="t" style={{ minWidth: "360px" }}>
                    <thead>
                      <tr>
                        <th scope="col" style={{ width: "44%" }}>Item</th>
                        <th scope="col" style={{ width: "12%", textAlign: "right" }}>Qty</th>
                        <th scope="col" style={{ width: "20%", textAlign: "right" }}>Rate</th>
                        <th scope="col" style={{ width: "24%", textAlign: "right" }}>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <th scope="row" style={{ fontWeight: "500" }}>
                          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                            <span>Steel bottle 750 ml</span>
                            <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>One-colour logo print · HSN 7323</span>
                          </div>
                        </th>
                        <td style={{ textAlign: "right" }}>400</td>
                        <td style={{ textAlign: "right" }}>₹309.32</td>
                        <td style={{ textAlign: "right" }}>₹1,23,729</td>
                      </tr>
                    </tbody>
                    <tfoot>
                      <tr>
                        <td style={{ fontWeight: "600" }}>Total incl. GST 18% (₹22,271)</td>
                        <td style={{ fontWeight: "600", textAlign: "right" }}>
                          <br />
                        </td>
                        <td style={{ fontWeight: "600", textAlign: "right" }}>
                          <br />
                        </td>
                        <td style={{ fontWeight: "600", textAlign: "right" }}>₹1,46,000</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
              <p style={{ margin: "0", fontSize: "12.5px", lineHeight: "1.5", color: "#5F5B55" }}>
                Delivery by 24 Dec if confirmed by 16 Dec. 50% advance, balance on delivery.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "12px 14px", borderRadius: "10px", background: "#FFF4F1", border: "1px solid #FFD5CA" }}>
                <span style={{ fontSize: "13px", fontWeight: "600", color: "#8A2412" }}>Needs your approval</span>
                <span style={{ fontSize: "12.5px", color: "#8A2412" }}>Price is 4% below the usual rate for 400 pieces.</span>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 12l16-8-6 16-2.5-6.5z" />
                  </svg>
                  Approve and send on WhatsApp
                </button>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />
                  </svg>
                  Download PDF
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </Mock>
  );
}
