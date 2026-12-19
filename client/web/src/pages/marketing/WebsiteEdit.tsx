// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function WebsiteEdit() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Marketing · Website</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Edit website</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Click any part of the site to change it, or just tell your agent. Nothing changes on the live site until you tap Make live.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Undo</button>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }} data-go="website">Back to Website</button>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              Make live
            </button>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "280px minmax(0, 1fr) 300px", gap: "16px", alignItems: "start" }}>
          <aside style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "18px", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "16px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13.5px", fontWeight: "600" }}>
                <svg width="13" height="13" viewBox="0 0 28 28" aria-hidden="true">
                  <path d="M9 6l10 8-10 8" fill="none" stroke="#FF4D31" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Tell your agent what to change
              </span>
              <div style={{ padding: "12px", minHeight: "76px", boxSizing: "border-box", border: "1px solid #E2DED7", borderRadius: "10px", background: "#FAF9F7", fontSize: "14px", lineHeight: "1.5" }}>Change the banner to say free logo printing on 100+ pieces</div>
              <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M13 3L5 14h6l-1 7 8-11h-6z" />
                </svg>
                Change it
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px", paddingTop: "12px", borderTop: "1px solid #EEEBE6" }}>
              <span style={{ fontSize: "12.5px", fontWeight: "600", color: "#6E6963", padding: "0 12px 4px" }}>SECTIONS · SWITCH OFF TO HIDE</span>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", padding: "10px 12px", borderRadius: "10px" }}>
                <span style={{ fontSize: "14px", fontWeight: "500" }}>Top bar and menu</span>
                <button role="switch" aria-checked="true" aria-label="Top bar and menu" style={{ position: "relative", flex: "none", width: "48px", height: "28px", border: "0", borderRadius: "999px", background: "#141414", cursor: "pointer" }}>
                  <span style={{ position: "absolute", top: "3px", right: "3px", width: "22px", height: "22px", borderRadius: "50%", background: "#FFFFFF" }} />
                </button>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", padding: "10px 12px", borderRadius: "10px", background: "#141414", color: "#FFFFFF" }}>
                <span style={{ fontSize: "14px", fontWeight: "600" }}>Big banner</span>
                <button role="switch" aria-checked="true" aria-label="Big banner" style={{ position: "relative", flex: "none", width: "48px", height: "28px", border: "0", borderRadius: "999px", background: "#141414", cursor: "pointer" }}>
                  <span style={{ position: "absolute", top: "3px", right: "3px", width: "22px", height: "22px", borderRadius: "50%", background: "#FFFFFF" }} />
                </button>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", padding: "10px 12px", borderRadius: "10px" }}>
                <span style={{ fontSize: "14px", fontWeight: "500" }}>Best sellers</span>
                <button role="switch" aria-checked="true" aria-label="Best sellers" style={{ position: "relative", flex: "none", width: "48px", height: "28px", border: "0", borderRadius: "999px", background: "#141414", cursor: "pointer" }}>
                  <span style={{ position: "absolute", top: "3px", right: "3px", width: "22px", height: "22px", borderRadius: "50%", background: "#FFFFFF" }} />
                </button>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", padding: "10px 12px", borderRadius: "10px" }}>
                <span style={{ fontSize: "14px", fontWeight: "500" }}>Google reviews</span>
                <button role="switch" aria-checked="true" aria-label="Google reviews" style={{ position: "relative", flex: "none", width: "48px", height: "28px", border: "0", borderRadius: "999px", background: "#141414", cursor: "pointer" }}>
                  <span style={{ position: "absolute", top: "3px", right: "3px", width: "22px", height: "22px", borderRadius: "50%", background: "#FFFFFF" }} />
                </button>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", padding: "10px 12px", borderRadius: "10px" }}>
                <span style={{ fontSize: "14px", fontWeight: "500" }}>Enquiry form</span>
                <button role="switch" aria-checked="true" aria-label="Enquiry form" style={{ position: "relative", flex: "none", width: "48px", height: "28px", border: "0", borderRadius: "999px", background: "#141414", cursor: "pointer" }}>
                  <span style={{ position: "absolute", top: "3px", right: "3px", width: "22px", height: "22px", borderRadius: "50%", background: "#FFFFFF" }} />
                </button>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", padding: "10px 12px", borderRadius: "10px" }}>
                <span style={{ fontSize: "14px", fontWeight: "500" }}>Corporate gifting</span>
                <button role="switch" aria-checked="false" aria-label="Corporate gifting" style={{ position: "relative", flex: "none", width: "48px", height: "28px", border: "0", borderRadius: "999px", background: "#D9D4CC", cursor: "pointer" }}>
                  <span style={{ position: "absolute", top: "3px", left: "3px", width: "22px", height: "22px", borderRadius: "50%", background: "#FFFFFF" }} />
                </button>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", padding: "10px 12px", borderRadius: "10px" }}>
                <span style={{ fontSize: "14px", fontWeight: "500" }}>Footer</span>
                <button role="switch" aria-checked="true" aria-label="Footer" style={{ position: "relative", flex: "none", width: "48px", height: "28px", border: "0", borderRadius: "999px", background: "#141414", cursor: "pointer" }}>
                  <span style={{ position: "absolute", top: "3px", right: "3px", width: "22px", height: "22px", borderRadius: "50%", background: "#FFFFFF" }} />
                </button>
              </div>
            </div>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Add a section
            </button>
          </aside>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px", minWidth: "0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div role="group" aria-label="Preview size" style={{ display: "flex", padding: "3px", border: "1px solid #E2DED7", borderRadius: "10px", background: "#FFFFFF" }}>
                <button aria-pressed="true" style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "#141414", fontFamily: "inherit", fontSize: "13px", fontWeight: "500", color: "#FFFFFF", cursor: "pointer" }}>Computer</button>
                <button style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "transparent", fontFamily: "inherit", fontSize: "13px", color: "#5F5B55", cursor: "pointer" }}>Phone</button>
              </div>
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>Changes are saved. Not live yet.</span>
            </div>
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
                  novaenterprises.in
                </span>
              </div>
              <div style={{  }}>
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
                  <div style={{ position: "relative", outline: "2px solid #FF4D31", outlineOffset: "-2px" }}>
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
                    <span style={{ position: "absolute", top: "8px", right: "8px", padding: "3px 8px", borderRadius: "6px", background: "#FF4D31", color: "#141414", fontSize: "11px", fontWeight: "700" }}>Editing</span>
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
                  <div style={{ display: "flex", alignItems: "center", gap: "16px", padding: "16px 24px", background: "#FBFAF8", borderTop: "1px solid #F0EEEA" }}>
                    <span style={{ fontSize: "22px", fontWeight: "600" }}>4.6</span>
                    <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                      <span style={{ color: "#B7791F", fontSize: "13px" }}>★★★★★</span>
                      <span style={{ fontSize: "12px", color: "#5F5B55" }}>214 reviews on Google · shown live</span>
                    </span>
                    <span style={{ flex: "1", fontSize: "12.5px", color: "#2E2C29" }}>“Fast delivery and the logo print is very neat.” — Manoj P.</span>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "22px 24px" }}>
                    <span style={{ fontSize: "17px", fontWeight: "600" }}>Get a quote in 10 minutes</span>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr)) auto", gap: "10px", alignItems: "end" }}>
                      <span style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <span style={{ fontSize: "11.5px", color: "#5F5B55" }}>Name</span>
                        <span style={{ height: "32px", border: "1px solid #DDD8D0", borderRadius: "7px", background: "#FFFFFF" }} />
                      </span>
                      <span style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <span style={{ fontSize: "11.5px", color: "#5F5B55" }}>Phone</span>
                        <span style={{ height: "32px", border: "1px solid #DDD8D0", borderRadius: "7px", background: "#FFFFFF" }} />
                      </span>
                      <span style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <span style={{ fontSize: "11.5px", color: "#5F5B55" }}>Product</span>
                        <span style={{ height: "32px", border: "1px solid #DDD8D0", borderRadius: "7px", background: "#FFFFFF" }} />
                      </span>
                      <span style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <span style={{ fontSize: "11.5px", color: "#5F5B55" }}>Quantity</span>
                        <span style={{ height: "32px", border: "1px solid #DDD8D0", borderRadius: "7px", background: "#FFFFFF" }} />
                      </span>
                      <span style={{ padding: "9px 16px", borderRadius: "8px", background: "#FF4D31", color: "#141414", fontSize: "12.5px", fontWeight: "700" }}>Send</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <aside style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "18px", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "16px" }}>
            <span style={{ fontSize: "17px", fontWeight: "600" }}>Big banner</span>
            <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ fontSize: "13px", fontWeight: "500" }}>Small label</span>
              <span style={{ display: "block", padding: "10px 12px", boxSizing: "border-box", border: "1px solid #E2DED7", borderRadius: "10px", fontSize: "14px", lineHeight: "1.45" }}>Christmas offer · 10% off till 31 Dec</span>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ fontSize: "13px", fontWeight: "500" }}>Heading</span>
              <span style={{ display: "block", padding: "10px 12px", minHeight: "64px", boxSizing: "border-box", border: "1px solid #E2DED7", borderRadius: "10px", fontSize: "14px", lineHeight: "1.45" }}>Steel bottles and kitchenware, wholesale. With your logo.</span>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ fontSize: "13px", fontWeight: "500" }}>Line below</span>
              <span style={{ display: "block", padding: "10px 12px", minHeight: "64px", boxSizing: "border-box", border: "1px solid #E2DED7", borderRadius: "10px", fontSize: "14px", lineHeight: "1.45" }}>For shops, offices and corporate gifting across Gujarat.</span>
            </label>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ fontSize: "13px", fontWeight: "500" }}>Photo</span>
              <div data-picture-slot="" style={{ height: "90px", borderRadius: "10px", background: "#EFEBE4", display: "grid", placeItems: "center", fontSize: "12px", color: "#5F5B55" }}>Product photo</div>
            </div>
            <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span style={{ fontSize: "13px", fontWeight: "500" }}>Main button</span>
              <span style={{ display: "block", padding: "10px 12px", boxSizing: "border-box", border: "1px solid #E2DED7", borderRadius: "10px", fontSize: "14px", lineHeight: "1.45" }}>Get price on WhatsApp</span>
            </label>
            <span style={{ fontSize: "12.5px", lineHeight: "1.45", color: "#5F5B55" }}>The WhatsApp button opens a chat with your WhatsApp agent.</span>
          </aside>
        </div>
      </div>
    </Mock>
  );
}
