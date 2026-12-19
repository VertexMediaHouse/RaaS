// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function CaReview() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Accounts · CA review</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Review entries</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>Approve today's entries, then they go to Tally and your CA.</p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <circle cx="9" cy="10" r="2" />
                <path d="M21 16l-5-5-9 9" />
              </svg>
              Upload bill photos
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
            <div role="group" aria-label="Range" style={{ display: "flex", padding: "3px", border: "1px solid #E2DED7", borderRadius: "10px", background: "#FFFFFF" }}>
              <button aria-pressed="true" style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "#141414", fontFamily: "inherit", fontSize: "13px", fontWeight: "500", color: "#FFFFFF", cursor: "pointer" }}>Today</button>
              <button style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "transparent", fontFamily: "inherit", fontSize: "13px", color: "#5F5B55", cursor: "pointer" }}>This week</button>
            </div>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>Type</span>
              {" All"}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#6E6963" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            <span style={{ marginLeft: "auto", fontSize: "13px", color: "#5F5B55" }}>Last approved yesterday, 7:40 PM</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 360px", gap: "16px", alignItems: "start" }}>
            <section aria-labelledby="careview-rv1" style={{ display: "flex", flexDirection: "column", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
                <h2 id="careview-rv1" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Needs a look</h2>
                <span style={{ fontSize: "12.5px", color: "#6E6963" }}>3 entries</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "24px 1fr 120px 150px", gap: "14px", alignItems: "center", padding: "13px 16px", background: "#FFF7F4", borderTop: "1px solid #EEEBE6" }}>
                <input id="careview-e1" type="checkbox" aria-label="Approve Shree Transport" style={{ width: "18px", height: "18px", accentColor: "#141414" }} />
                <label htmlFor="careview-e1" style={{ display: "flex", flexDirection: "column", gap: "3px", cursor: "pointer" }}>
                  <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", fontSize: "14px", fontWeight: "500" }}>
                    Shree Transport
                    <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>AI not sure</span>
                  </span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Expense · Freight · ledger: Delivery charges?</span>
                </label>
                <span style={{ textAlign: "right", fontSize: "16px", fontWeight: "600" }}>₹4,800</span>
                <span style={{ fontSize: "12px", color: "#6E6963", textAlign: "right" }}>Bill photo · Sameer</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "24px 1fr 120px 150px", gap: "14px", alignItems: "center", padding: "13px 16px", background: "#FFF7F4", borderTop: "1px solid #EEEBE6" }}>
                <input id="careview-e2" type="checkbox" aria-label="Approve Amazon Business" style={{ width: "18px", height: "18px", accentColor: "#141414" }} />
                <label htmlFor="careview-e2" style={{ display: "flex", flexDirection: "column", gap: "3px", cursor: "pointer" }}>
                  <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", fontSize: "14px", fontWeight: "500" }}>
                    Amazon Business
                    <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>AI not sure</span>
                  </span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Expense · Office chairs · asset or expense?</span>
                </label>
                <span style={{ textAlign: "right", fontSize: "16px", fontWeight: "600" }}>₹12,390</span>
                <span style={{ fontSize: "12px", color: "#6E6963", textAlign: "right" }}>Bill photo · Rakesh</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "24px 1fr 120px 150px", gap: "14px", alignItems: "center", padding: "13px 16px", background: "#FFF7F4", borderTop: "1px solid #EEEBE6" }}>
                <input id="careview-e3" type="checkbox" aria-label="Approve Unknown UPI ₹25,000" style={{ width: "18px", height: "18px", accentColor: "#141414" }} />
                <label htmlFor="careview-e3" style={{ display: "flex", flexDirection: "column", gap: "3px", cursor: "pointer" }}>
                  <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", fontSize: "14px", fontWeight: "500" }}>
                    Unknown UPI ₹25,000
                    <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FFE3DC", color: "#A42C16", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>AI not sure</span>
                  </span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Receipt · Bank credit · no matching invoice</span>
                </label>
                <span style={{ textAlign: "right", fontSize: "16px", fontWeight: "600" }}>₹25,000</span>
                <span style={{ fontSize: "12px", color: "#6E6963", textAlign: "right" }}>Bank statement</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px", borderTop: "1px solid #E7E4DE" }}>
                <h2 style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Ready to approve</h2>
                <span style={{ fontSize: "12.5px", color: "#6E6963" }}>43 entries · 5 shown</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "24px 1fr 120px 150px", gap: "14px", alignItems: "center", padding: "13px 16px", borderTop: "1px solid #EEEBE6" }}>
                <input id="careview-e4" type="checkbox" aria-label="Approve Joshi Gifts" style={{ width: "18px", height: "18px", accentColor: "#141414" }} />
                <label htmlFor="careview-e4" style={{ display: "flex", flexDirection: "column", gap: "3px", cursor: "pointer" }}>
                  <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", fontSize: "14px", fontWeight: "500" }}>Joshi Gifts</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Sales invoice · INV-2026-365 · GST 18%</span>
                </label>
                <span style={{ textAlign: "right", fontSize: "16px", fontWeight: "600" }}>₹73,000</span>
                <span style={{ fontSize: "12px", color: "#6E6963", textAlign: "right" }}>RaaS invoice</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "24px 1fr 120px 150px", gap: "14px", alignItems: "center", padding: "13px 16px", borderTop: "1px solid #EEEBE6" }}>
                <input id="careview-e5" type="checkbox" aria-label="Approve Kavya Exports" style={{ width: "18px", height: "18px", accentColor: "#141414" }} />
                <label htmlFor="careview-e5" style={{ display: "flex", flexDirection: "column", gap: "3px", cursor: "pointer" }}>
                  <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", fontSize: "14px", fontWeight: "500" }}>Kavya Exports</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Receipt · Against INV-2026-364</span>
                </label>
                <span style={{ textAlign: "right", fontSize: "16px", fontWeight: "600" }}>₹2,10,000</span>
                <span style={{ fontSize: "12px", color: "#6E6963", textAlign: "right" }}>Razorpay</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "24px 1fr 120px 150px", gap: "14px", alignItems: "center", padding: "13px 16px", borderTop: "1px solid #EEEBE6" }}>
                <input id="careview-e6" type="checkbox" aria-label="Approve Steelcraft Industries" style={{ width: "18px", height: "18px", accentColor: "#141414" }} />
                <label htmlFor="careview-e6" style={{ display: "flex", flexDirection: "column", gap: "3px", cursor: "pointer" }}>
                  <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", fontSize: "14px", fontWeight: "500" }}>Steelcraft Industries</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Purchase · PO-2026-088 · 600 bottles</span>
                </label>
                <span style={{ textAlign: "right", fontSize: "16px", fontWeight: "600" }}>₹1,86,000</span>
                <span style={{ fontSize: "12px", color: "#6E6963", textAlign: "right" }}>Supplier bill · email</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "24px 1fr 120px 150px", gap: "14px", alignItems: "center", padding: "13px 16px", borderTop: "1px solid #EEEBE6" }}>
                <input id="careview-e7" type="checkbox" aria-label="Approve Torrent Power" style={{ width: "18px", height: "18px", accentColor: "#141414" }} />
                <label htmlFor="careview-e7" style={{ display: "flex", flexDirection: "column", gap: "3px", cursor: "pointer" }}>
                  <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", fontSize: "14px", fontWeight: "500" }}>Torrent Power</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Expense · Electricity · godown 1</span>
                </label>
                <span style={{ textAlign: "right", fontSize: "16px", fontWeight: "600" }}>₹9,640</span>
                <span style={{ fontSize: "12px", color: "#6E6963", textAlign: "right" }}>Bill photo · Anil</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "24px 1fr 120px 150px", gap: "14px", alignItems: "center", padding: "13px 16px", borderTop: "1px solid #EEEBE6" }}>
                <input id="careview-e8" type="checkbox" aria-label="Approve Meta ads" style={{ width: "18px", height: "18px", accentColor: "#141414" }} />
                <label htmlFor="careview-e8" style={{ display: "flex", flexDirection: "column", gap: "3px", cursor: "pointer" }}>
                  <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", fontSize: "14px", fontWeight: "500" }}>Meta ads</span>
                  <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Expense · Ads · December</span>
                </label>
                <span style={{ textAlign: "right", fontSize: "16px", fontWeight: "600" }}>₹11,900</span>
                <span style={{ fontSize: "12px", color: "#6E6963", textAlign: "right" }}>Auto from Meta</span>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", padding: "16px 22px", borderTop: "1px solid #E7E4DE", background: "#FAF9F7" }}>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                  Approve 43 and push to Tally
                </button>
              </div>
            </section>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <section aria-labelledby="careview-h38" style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                  <h2 id="careview-h38" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Your CA</h2>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <span style={{ width: "44px", height: "44px", flex: "none", borderRadius: "50%", background: "#E6E4F7", color: "#3E3794", display: "grid", placeItems: "center", fontSize: "15.0px", fontWeight: "600" }}>MA</span>
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "15px", fontWeight: "600" }}>{"Mehta & Associates"}</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>CA Nirav Mehta · +91 98240 •••56</span>
                  </div>
                </div>
                <dl style={{ margin: "0", display: "grid", gridTemplateColumns: "auto 1fr", gap: "10px 14px", fontSize: "13px" }}>
                  <dt style={{ color: "#5F5B55" }}>November pack</dt>
                  <dd style={{ margin: "0" }}>Sent 3 Dec · opened 4 Dec</dd>
                  <dt style={{ color: "#5F5B55" }}>GSTR-1</dt>
                  <dd style={{ margin: "0" }}>Filed by CA on 10 Dec</dd>
                  <dt style={{ color: "#5F5B55" }}>Access</dt>
                  <dd style={{ margin: "0" }}>View only · Accounts module</dd>
                </dl>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 12l16-8-6 16-2.5-6.5z" />
                  </svg>
                  Send December pack on 1 Jan
                </button>
              </section>
              <section aria-labelledby="careview-h39" style={{ display: "flex", flexDirection: "column", gap: "4px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                  <h2 id="careview-h39" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>How review works</h2>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 0" }}>
                  <span style={{ flex: "none", display: "flex" }}>
                    <span style={{ width: "26px", height: "26px", borderRadius: "50%", background: "#F1EEE9", display: "grid", placeItems: "center", fontSize: "12px", fontWeight: "600" }}>1</span>
                  </span>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>RaaS creates entries</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>From invoices, payments, bill photos and bank</span>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", display: "flex" }}>
                    <span style={{ width: "26px", height: "26px", borderRadius: "50%", background: "#F1EEE9", display: "grid", placeItems: "center", fontSize: "12px", fontWeight: "600" }}>2</span>
                  </span>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>You check once a day</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Takes about 5 minutes</span>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "10px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", display: "flex" }}>
                    <span style={{ width: "26px", height: "26px", borderRadius: "50%", background: "#F1EEE9", display: "grid", placeItems: "center", fontSize: "12px", fontWeight: "600" }}>3</span>
                  </span>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>Pushed to Tally</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Your CA works in Tally as usual</span>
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
