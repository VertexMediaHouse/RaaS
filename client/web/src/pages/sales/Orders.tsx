// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function Orders() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Sales</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Orders</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              From accepted quote to delivery. Stock, invoice and payment update on their own.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              New order
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", gap: "16px", alignItems: "start" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Orders this month</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>41</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>₹22.6 L</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>To pack</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>4</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>2 need logo printing</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>On the way</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>3</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>tracked live</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px", padding: "20px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Delivered</span>
              <span style={{ fontSize: "34px", fontWeight: "600", letterSpacing: "-0.02em", lineHeight: "1.1" }}>34</span>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", fontSize: "12.5px", color: "#5F5B55" }}>
                <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>97% on time</span>
              </span>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Delivery</span>
              {" All"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Payment</span>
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
            <span style={{ marginLeft: "auto", fontSize: "13px", color: "#5F5B55" }}>Orders are created when a quote is accepted</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 360px", gap: "16px", alignItems: "start" }}>
            <section aria-labelledby="orders-h53" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
                <h2 id="orders-h53" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Orders</h2>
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
                <table className="t" style={{ minWidth: "880px" }}>
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: "10%" }}>Order</th>
                      <th scope="col" style={{ width: "19%" }}>Client</th>
                      <th scope="col" style={{ width: "22%" }}>Items</th>
                      <th scope="col" style={{ width: "12%", textAlign: "right" }}>Amount</th>
                      <th scope="col" style={{ width: "14%" }}>Payment</th>
                      <th scope="col" style={{ width: "14%" }}>Delivery</th>
                      <th scope="col" style={{ width: "9%" }}>Invoice</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>#1207</span>
                      </th>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Joshi Gifts</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Hetal Joshi</span>
                        </div>
                      </td>
                      <td>Steel bottle 750 ml × 400 · logo</td>
                      <td style={{ textAlign: "right" }}>₹1,46,000</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E2EEF8", color: "#1F5785", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Advance paid</span>
                      </td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>To pack</span>
                      </td>
                      <td>INV-365</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>#1206</span>
                      </th>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Desai Mart</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Sunita Desai</span>
                        </div>
                      </td>
                      <td>Mixed kitchen range · 38 items</td>
                      <td style={{ textAlign: "right" }}>₹62,400</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Due 30 Dec</span>
                      </td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Packed</span>
                      </td>
                      <td>INV-363</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>#1204</span>
                      </th>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Kavya Exports</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Export</span>
                        </div>
                      </td>
                      <td>Vacuum flask 1 L × 600</td>
                      <td style={{ textAlign: "right" }}>₹4,20,000</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FBEFD2", color: "#7A5300", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Part paid</span>
                      </td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>On the way</span>
                      </td>
                      <td>INV-364</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>#1205</span>
                      </th>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Ghanshyam Stores</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Dealer</span>
                        </div>
                      </td>
                      <td>Lunch box 3-tier × 240</td>
                      <td style={{ textAlign: "right" }}>₹1,14,000</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Paid</span>
                      </td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Delivered</span>
                      </td>
                      <td>INV-339</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>#1203</span>
                      </th>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>Rao Kitchenware</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Retail</span>
                        </div>
                      </td>
                      <td>Non-stick pan 24 cm × 80</td>
                      <td style={{ textAlign: "right" }}>₹58,000</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FDE7E2", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Overdue</span>
                      </td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Delivered</span>
                      </td>
                      <td>INV-355</td>
                    </tr>
                    <tr>
                      <th scope="row" style={{ fontWeight: "500" }}>
                        <span style={{ whiteSpace: "nowrap" }}>#1202</span>
                      </th>
                      <td>
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <span>ShopKart</span>
                          <span style={{ fontSize: "12px", fontWeight: "400", color: "#6E6963" }}>Online reseller</span>
                        </div>
                      </td>
                      <td>Steel bottle 750 ml × 300</td>
                      <td style={{ textAlign: "right" }}>₹71,400</td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Paid</span>
                      </td>
                      <td>
                        <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Delivered</span>
                      </td>
                      <td>INV-352</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
            <section aria-labelledby="orders-h52" style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <h2 id="orders-h52" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Order #1204</h2>
                <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>On the way</span>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "15px", fontWeight: "600" }}>Kavya Exports · 600 flasks</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>₹4,20,000 · ₹2,10,000 paid · ₹2,10,000 due 22 Dec</span>
                </div>
                <div>
                  <div style={{ display: "flex", gap: "14px" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                      <span style={{ width: "14px", height: "14px", borderRadius: "50%", marginTop: "3px", background: "#141414", border: "2px solid #141414" }} />
                      <span style={{ flex: "1", width: "2px", minHeight: "26px", background: "#141414" }} />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "2px", paddingBottom: "14px" }}>
                      <span style={{ fontSize: "14px", fontWeight: "500", color: "#141414" }}>Order confirmed</span>
                      <span style={{ fontSize: "12px", color: "#6E6963" }}>11 Dec, 4:10 PM</span>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "14px" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                      <span style={{ width: "14px", height: "14px", borderRadius: "50%", marginTop: "3px", background: "#141414", border: "2px solid #141414" }} />
                      <span style={{ flex: "1", width: "2px", minHeight: "26px", background: "#141414" }} />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "2px", paddingBottom: "14px" }}>
                      <span style={{ fontSize: "14px", fontWeight: "500", color: "#141414" }}>Packed · 600 flasks</span>
                      <span style={{ fontSize: "12px", color: "#6E6963" }}>15 Dec, 6:40 PM</span>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "14px" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                      <span style={{ width: "14px", height: "14px", borderRadius: "50%", marginTop: "3px", background: "#141414", border: "2px solid #141414" }} />
                      <span style={{ flex: "1", width: "2px", minHeight: "26px", background: "#141414" }} />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "2px", paddingBottom: "14px" }}>
                      <span style={{ fontSize: "14px", fontWeight: "500", color: "#141414" }}>Invoice sent with payment link</span>
                      <span style={{ fontSize: "12px", color: "#6E6963" }}>15 Dec, 6:42 PM</span>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "14px" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                      <span style={{ width: "14px", height: "14px", borderRadius: "50%", marginTop: "3px", background: "#FF4D31", border: "2px solid #FF4D31" }} />
                      <span style={{ flex: "1", width: "2px", minHeight: "26px", background: "#E2DED7" }} />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "2px", paddingBottom: "14px" }}>
                      <span style={{ fontSize: "14px", fontWeight: "600", color: "#141414" }}>Out for delivery · GJ01 •• 4421</span>
                      <span style={{ fontSize: "12px", color: "#6E6963" }}>Today, 11:05 AM</span>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "14px" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                      <span style={{ width: "14px", height: "14px", borderRadius: "50%", marginTop: "3px", background: "#FFFFFF", border: "2px solid #D9D4CC" }} />
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "2px", paddingBottom: "14px" }}>
                      <span style={{ fontSize: "14px", fontWeight: "500", color: "#5F5B55" }}>Delivered</span>
                      <span style={{ fontSize: "12px", color: "#6E6963" }}>Expected today by 5 PM</span>
                    </div>
                  </div>
                </div>
                <p style={{ margin: "0", fontSize: "12.5px", lineHeight: "1.5", color: "#5F5B55" }}>
                  The client gets a WhatsApp update at every step, with the driver's number when the order is out for delivery.
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z" />
                    </svg>
                    Call driver
                  </button>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 12l16-8-6 16-2.5-6.5z" />
                    </svg>
                    Share tracking
                  </button>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </Mock>
  );
}
