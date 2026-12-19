// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function WebsiteCreate() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Marketing · Website</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Create your website</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              3 steps, about 2 minutes. Your agent writes the words and picks the photos from what RaaS already knows.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <div role="group" aria-label="Language" style={{ display: "flex", padding: "3px", border: "1px solid #E2DED7", borderRadius: "10px", background: "#FFFFFF" }}>
              <button aria-pressed="true" style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "#141414", color: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", fontWeight: "500", cursor: "pointer" }}>English</button>
              <button style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "transparent", fontFamily: "inherit", fontSize: "13px", color: "#5F5B55", cursor: "pointer" }}>हिंदी</button>
              <button style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "transparent", fontFamily: "inherit", fontSize: "13px", color: "#5F5B55", cursor: "pointer" }}>ગુજરાતી</button>
            </div>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 520px", gap: "24px", alignItems: "start" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <section style={{ display: "flex", gap: "16px", padding: "22px", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "18px" }}>
              <span style={{ flex: "none", width: "34px", height: "34px", borderRadius: "50%", background: "#141414", display: "grid", placeItems: "center" }}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </span>
              <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "14px" }}>
                <h2 style={{ margin: "0", fontSize: "19px", fontWeight: "600" }}>About your business</h2>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
                  <span style={{ fontSize: "14px", color: "#5F5B55" }}>
                    Taken from your RaaS profile, Google profile and Inventory: name, address, 18 products, prices, photos and 214 reviews.
                  </span>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Check details</button>
                </div>
              </div>
            </section>
            <section style={{ display: "flex", gap: "16px", padding: "22px", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "18px" }}>
              <span style={{ flex: "none", width: "34px", height: "34px", borderRadius: "50%", background: "#141414", display: "grid", placeItems: "center" }}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </span>
              <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "14px" }}>
                <h2 style={{ margin: "0", fontSize: "19px", fontWeight: "600" }}>Pick a look</h2>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))", gap: "12px" }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "12px", border: "2px solid #141414", borderRadius: "14px", cursor: "pointer" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px", padding: "10px", height: "120px", boxSizing: "border-box", borderRadius: "10px", background: "#FBFAF8" }}>
                      <span style={{ width: "60%", height: "10px", borderRadius: "4px", background: "#141414" }} />
                      <span style={{ width: "80%", height: "6px", borderRadius: "4px", background: "#CFCAC2" }} />
                      <span style={{ flex: "1", borderRadius: "6px", background: "#E9E4DC" }} />
                    </div>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <input type="radio" name="look" defaultChecked style={{ width: "18px", height: "18px", accentColor: "#141414" }} />
                      <span style={{ display: "flex", flexDirection: "column" }}>
                        <span style={{ fontSize: "14.5px", fontWeight: "600" }}>Clean</span>
                        <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Light, lots of space</span>
                      </span>
                    </span>
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "12px", border: "1px solid #E7E4DE", borderRadius: "14px", cursor: "pointer" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px", padding: "10px", height: "120px", boxSizing: "border-box", borderRadius: "10px", background: "#141414" }}>
                      <span style={{ width: "60%", height: "10px", borderRadius: "4px", background: "#FFFFFF" }} />
                      <span style={{ width: "80%", height: "6px", borderRadius: "4px", background: "#CFCAC2" }} />
                      <span style={{ flex: "1", borderRadius: "6px", background: "#2A2A2A" }} />
                    </div>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <input type="radio" name="look" style={{ width: "18px", height: "18px", accentColor: "#141414" }} />
                      <span style={{ display: "flex", flexDirection: "column" }}>
                        <span style={{ fontSize: "14.5px", fontWeight: "600" }}>Bold</span>
                        <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Dark, strong photos</span>
                      </span>
                    </span>
                  </label>
                  <label style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "12px", border: "1px solid #E7E4DE", borderRadius: "14px", cursor: "pointer" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px", padding: "10px", height: "120px", boxSizing: "border-box", borderRadius: "10px", background: "#F4EFE6" }}>
                      <span style={{ width: "60%", height: "10px", borderRadius: "4px", background: "#141414" }} />
                      <span style={{ width: "80%", height: "6px", borderRadius: "4px", background: "#CFCAC2" }} />
                      <span style={{ flex: "1", borderRadius: "6px", background: "#E9E4DC" }} />
                    </div>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <input type="radio" name="look" style={{ width: "18px", height: "18px", accentColor: "#141414" }} />
                      <span style={{ display: "flex", flexDirection: "column" }}>
                        <span style={{ fontSize: "14.5px", fontWeight: "600" }}>Warm</span>
                        <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Soft colours, friendly</span>
                      </span>
                    </span>
                  </label>
                </div>
                <span style={{ fontSize: "13px", color: "#5F5B55" }}>
                  Your logo colour is used on buttons. You can change the look any time.
                </span>
              </div>
            </section>
            <section style={{ display: "flex", gap: "16px", padding: "22px", background: "#FFFFFF", border: "2px solid #141414", borderRadius: "18px" }}>
              <span style={{ flex: "none", width: "34px", height: "34px", borderRadius: "50%", background: "#FF4D31", color: "#141414", display: "grid", placeItems: "center", fontSize: "15px", fontWeight: "700" }}>3</span>
              <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "14px" }}>
                <h2 style={{ margin: "0", fontSize: "19px", fontWeight: "600" }}>Your agent builds it</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "14px" }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                    Home page with your best sellers
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "14px" }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                    18 product pages with prices
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "14px" }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                    Corporate gifting page
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "14px" }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                    Enquiry form, connected to Sales
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "14px" }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                    Google reviews and WhatsApp button
                  </span>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", paddingTop: "6px", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ fontSize: "13.5px", color: "#5F5B55" }}>Takes about 1 minute. Nothing is live until you say so.</span>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }} data-go="website-edit">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M13 3L5 14h6l-1 7 8-11h-6z" />
                    </svg>
                    Build my website
                  </button>
                </div>
              </div>
            </section>
          </div>
          <aside style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <span style={{ fontSize: "13px", color: "#6E6963" }}>Preview while it builds</span>
            <div style={{ display: "flex", flexDirection: "column", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", background: "#FFFFFF" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 14px", background: "#F3F1ED", borderBottom: "1px solid #E7E4DE" }}>
                <span style={{ display: "flex", gap: "6px" }}>
                  <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#E2DED7" }} />
                  <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#E2DED7" }} />
                  <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#E2DED7" }} />
                </span>
                <span style={{ flex: "1", display: "flex", alignItems: "center", gap: "6px", padding: "5px 12px", borderRadius: "8px", background: "#FFFFFF", fontSize: "12.5px", color: "#5F5B55" }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z" />
                  </svg>
                  novaenterprises.raas.site
                </span>
              </div>
              <div style={{ height: "420px", overflow: "hidden" }}>
                <div style={{ color: "#141414", background: "#FFFFFF" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 24px", borderBottom: "1px solid #F0EEEA" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", fontWeight: "700" }}>
                      <svg width="16" height="16" viewBox="0 0 28 28" aria-hidden="true">
                        <path d="M9 6l10 8-10 8" fill="none" stroke="#FF4D31" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      Nova Enterprises
                    </span>
                    <span style={{ display: "flex", gap: "18px", fontSize: "12.5px", color: "#5F5B55" }}>
                      <span>Products</span>
                      <span>Corporate gifting</span>
                      <span>About</span>
                      <span>Contact</span>
                    </span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1fr", gap: "20px", alignItems: "center", padding: "28px 24px", background: "#FBFAF8" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                      <span style={{ alignSelf: "flex-start", padding: "3px 10px", borderRadius: "999px", background: "#FFE9E4", color: "#A42C16", fontSize: "11px", fontWeight: "600" }}>Christmas offer · 10% off till 31 Dec</span>
                      <span style={{ fontSize: "26px", fontWeight: "600", lineHeight: "1.15" }}>Steel bottles and kitchenware, wholesale. With your logo.</span>
                      <span style={{ fontSize: "13px", lineHeight: "1.5", color: "#5F5B55" }}>
                        For shops, offices and corporate gifting across Gujarat. Orders from 100 pieces.
                      </span>
                      <span style={{ display: "flex", gap: "8px", paddingTop: "4px" }}>
                        <span style={{ padding: "9px 14px", borderRadius: "8px", background: "#141414", color: "#FFFFFF", fontSize: "12.5px", fontWeight: "600" }}>Get price on WhatsApp</span>
                        <span style={{ padding: "9px 14px", borderRadius: "8px", border: "1px solid #DDD8D0", fontSize: "12.5px", fontWeight: "600" }}>Send enquiry</span>
                      </span>
                    </div>
                    <div data-picture-slot="" style={{ aspectRatio: "4 / 3", borderRadius: "12px", background: "#EFEBE4", display: "grid", placeItems: "center", fontSize: "12px", color: "#5F5B55" }}>Product photo</div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "22px 24px" }}>
                    <span style={{ fontSize: "17px", fontWeight: "600" }}>Best sellers</span>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "12px" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <div data-picture-slot="" style={{ aspectRatio: "1 / 1", borderRadius: "10px", background: "#EFEBE4", display: "grid", placeItems: "center", fontSize: "11px", color: "#5F5B55" }}>Steel bottle 750 ml</div>
                        <span style={{ fontSize: "12.5px", fontWeight: "600" }}>Steel bottle 750 ml</span>
                        <span style={{ fontSize: "12px", color: "#5F5B55" }}>from ₹309</span>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <div data-picture-slot="" style={{ aspectRatio: "1 / 1", borderRadius: "10px", background: "#EFEBE4", display: "grid", placeItems: "center", fontSize: "11px", color: "#5F5B55" }}>Vacuum flask 1 L</div>
                        <span style={{ fontSize: "12.5px", fontWeight: "600" }}>Vacuum flask 1 L</span>
                        <span style={{ fontSize: "12px", color: "#5F5B55" }}>from ₹540</span>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <div data-picture-slot="" style={{ aspectRatio: "1 / 1", borderRadius: "10px", background: "#EFEBE4", display: "grid", placeItems: "center", fontSize: "11px", color: "#5F5B55" }}>Lunch box 3-tier</div>
                        <span style={{ fontSize: "12.5px", fontWeight: "600" }}>Lunch box 3-tier</span>
                        <span style={{ fontSize: "12px", color: "#5F5B55" }}>from ₹420</span>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <div data-picture-slot="" style={{ aspectRatio: "1 / 1", borderRadius: "10px", background: "#EFEBE4", display: "grid", placeItems: "center", fontSize: "11px", color: "#5F5B55" }}>Gift set</div>
                        <span style={{ fontSize: "12.5px", fontWeight: "600" }}>Gift set</span>
                        <span style={{ fontSize: "12px", color: "#5F5B55" }}>from ₹890</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </Mock>
  );
}
