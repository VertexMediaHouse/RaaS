// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../mock';

export default function Requirements() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Requirements</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Requirement board</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Businesses on RaaS post what they need; others send quotes. Every reply becomes a lead in your Sales module.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Post requirement
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
            <div role="group" aria-label="Feed" style={{ display: "flex", padding: "3px", border: "1px solid #E2DED7", borderRadius: "10px", background: "#FFFFFF" }}>
              <button aria-pressed="true" style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "#141414", fontFamily: "inherit", fontSize: "13px", fontWeight: "500", color: "#FFFFFF", cursor: "pointer" }}>For you</button>
              <button style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "transparent", fontFamily: "inherit", fontSize: "13px", color: "#5F5B55", cursor: "pointer" }}>All</button>
              <button style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "transparent", fontFamily: "inherit", fontSize: "13px", color: "#5F5B55", cursor: "pointer" }}>My posts</button>
            </div>
            <button style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "36px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "999px", background: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", cursor: "pointer" }}>
              <span style={{ color: "#6E6963" }}>City</span>
              {" Gujarat"}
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
            <span style={{ marginLeft: "auto", fontSize: "13px", color: "#5F5B55" }}>3 new requirements match your products</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 340px", gap: "16px", alignItems: "start" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))", gap: "16px", alignItems: "start" }}>
              <article style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "18px", background: "#FFFFFF", border: "1px solid #FFB9A8", borderRadius: "14px" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "8px" }}>
                  <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FF4D31", color: "#141414", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Matches your products</span>
                  <span style={{ fontSize: "12px", color: "#6E6963" }}>2 h ago</span>
                </div>
                <span style={{ fontSize: "16px", fontWeight: "600", lineHeight: "1.35" }}>Steel water bottles 500 ml with company logo</span>
                <dl style={{ margin: "0", display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 12px", fontSize: "13px" }}>
                  <dt style={{ color: "#5F5B55" }}>Quantity</dt>
                  <dd style={{ margin: "0" }}>1,000 pieces</dd>
                  <dt style={{ color: "#5F5B55" }}>Deliver to</dt>
                  <dd style={{ margin: "0" }}>Ahmedabad</dd>
                </dl>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", paddingTop: "12px", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12.5px" }}>
                    <span style={{ fontWeight: "500" }}>Orbit Software Pvt Ltd</span>
                    <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Verified · GST checked</span>
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "12px", color: "#6E6963" }}>2 quotes</span>
                    <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Send quote</button>
                  </span>
                </div>
              </article>
              <article style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "18px", background: "#FFFFFF", border: "1px solid #FFB9A8", borderRadius: "14px" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "8px" }}>
                  <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FF4D31", color: "#141414", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Matches your products</span>
                  <span style={{ fontSize: "12px", color: "#6E6963" }}>5 h ago</span>
                </div>
                <span style={{ fontSize: "16px", fontWeight: "600", lineHeight: "1.35" }}>Vacuum flasks for staff Diwali gifts next year</span>
                <dl style={{ margin: "0", display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 12px", fontSize: "13px" }}>
                  <dt style={{ color: "#5F5B55" }}>Quantity</dt>
                  <dd style={{ margin: "0" }}>350 pieces</dd>
                  <dt style={{ color: "#5F5B55" }}>Deliver to</dt>
                  <dd style={{ margin: "0" }}>Gandhinagar</dd>
                </dl>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", paddingTop: "12px", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12.5px" }}>
                    <span style={{ fontWeight: "500" }}>Sunrise Hospitals</span>
                    <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Verified · GST checked</span>
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "12px", color: "#6E6963" }}>1 quotes</span>
                    <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Send quote</button>
                  </span>
                </div>
              </article>
              <article style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "18px", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "8px" }}>
                  <span style={{ fontSize: "12px", color: "#6E6963" }}>1 d ago</span>
                </div>
                <span style={{ fontSize: "16px", fontWeight: "600", lineHeight: "1.35" }}>5-ply corrugated boxes, 18×12×10 in</span>
                <dl style={{ margin: "0", display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 12px", fontSize: "13px" }}>
                  <dt style={{ color: "#5F5B55" }}>Quantity</dt>
                  <dd style={{ margin: "0" }}>2,000 boxes</dd>
                  <dt style={{ color: "#5F5B55" }}>Deliver to</dt>
                  <dd style={{ margin: "0" }}>Ahmedabad</dd>
                </dl>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", paddingTop: "12px", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12.5px" }}>
                    <span style={{ fontWeight: "500" }}>Shubh Foods</span>
                    <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Verified · GST checked</span>
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "12px", color: "#6E6963" }}>6 quotes</span>
                    <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>View</button>
                  </span>
                </div>
              </article>
              <article style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "18px", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "8px" }}>
                  <span style={{ fontSize: "12px", color: "#6E6963" }}>1 d ago</span>
                </div>
                <span style={{ fontSize: "16px", fontWeight: "600", lineHeight: "1.35" }}>Tempo on monthly rent for city deliveries</span>
                <dl style={{ margin: "0", display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 12px", fontSize: "13px" }}>
                  <dt style={{ color: "#5F5B55" }}>Quantity</dt>
                  <dd style={{ margin: "0" }}>2 tempos</dd>
                  <dt style={{ color: "#5F5B55" }}>Deliver to</dt>
                  <dd style={{ margin: "0" }}>Ahmedabad</dd>
                </dl>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", paddingTop: "12px", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12.5px" }}>
                    <span style={{ fontWeight: "500" }}>Patel Hardware</span>
                    <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Verified · GST checked</span>
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "12px", color: "#6E6963" }}>4 quotes</span>
                    <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>View</button>
                  </span>
                </div>
              </article>
              <article style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "18px", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "14px" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "8px" }}>
                  <span style={{ fontSize: "12px", color: "#6E6963" }}>2 d ago</span>
                </div>
                <span style={{ fontSize: "16px", fontWeight: "600", lineHeight: "1.35" }}>Printing vendor for product labels</span>
                <dl style={{ margin: "0", display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 12px", fontSize: "13px" }}>
                  <dt style={{ color: "#5F5B55" }}>Quantity</dt>
                  <dd style={{ margin: "0" }}>5,000 labels / month</dd>
                  <dt style={{ color: "#5F5B55" }}>Deliver to</dt>
                  <dd style={{ margin: "0" }}>Ahmedabad</dd>
                </dl>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", paddingTop: "12px", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12.5px" }}>
                    <span style={{ fontWeight: "500" }}>Freshly Co.</span>
                    <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Verified · GST checked</span>
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "12px", color: "#6E6963" }}>5 quotes</span>
                    <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>View</button>
                  </span>
                </div>
              </article>
              <article style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "18px", background: "#FFFFFF", border: "1px solid #FFB9A8", borderRadius: "14px" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "8px" }}>
                  <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#FF4D31", color: "#141414", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Matches your products</span>
                  <span style={{ fontSize: "12px", color: "#6E6963" }}>3 d ago</span>
                </div>
                <span style={{ fontSize: "16px", fontWeight: "600", lineHeight: "1.35" }}>Commercial kitchen utensils for new hotel</span>
                <dl style={{ margin: "0", display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 12px", fontSize: "13px" }}>
                  <dt style={{ color: "#5F5B55" }}>Quantity</dt>
                  <dd style={{ margin: "0" }}>Full set, 60 rooms</dd>
                  <dt style={{ color: "#5F5B55" }}>Deliver to</dt>
                  <dd style={{ margin: "0" }}>Udaipur</dd>
                </dl>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", paddingTop: "12px", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12.5px" }}>
                    <span style={{ fontWeight: "500" }}>Ananya Hotels</span>
                    <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "11px", fontWeight: "600", whiteSpace: "nowrap" }}>Verified · GST checked</span>
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "12px", color: "#6E6963" }}>3 quotes</span>
                    <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Send quote</button>
                  </span>
                </div>
              </article>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <section aria-labelledby="requirements-h44" style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                  <h2 id="requirements-h44" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Post a requirement</h2>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label htmlFor="requirements-r1" style={{ fontSize: "13px", fontWeight: "500" }}>What do you need?</label>
                  <input id="requirements-r1" type="text" placeholder="e.g. 2,000 cartons, 5-ply" style={{ minHeight: "44px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "10px", background: "#FAF9F7", fontFamily: "inherit", fontSize: "14px" }} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "10px" }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label htmlFor="requirements-r2" style={{ fontSize: "13px", fontWeight: "500" }}>Quantity</label>
                    <input id="requirements-r2" type="text" placeholder="2,000" style={{ minHeight: "44px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "10px", background: "#FAF9F7", fontFamily: "inherit", fontSize: "14px", minWidth: "0" }} />
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <label htmlFor="requirements-r3" style={{ fontSize: "13px", fontWeight: "500" }}>Needed by</label>
                    <input id="requirements-r3" type="text" placeholder="30 Dec" style={{ minHeight: "44px", padding: "0 12px", border: "1px solid #E2DED7", borderRadius: "10px", background: "#FAF9F7", fontFamily: "inherit", fontSize: "14px", minWidth: "0" }} />
                  </div>
                </div>
                <p style={{ margin: "0", fontSize: "12.5px", lineHeight: "1.5", color: "#5F5B55" }}>
                  Only verified businesses can quote. Quotes come to your WhatsApp inbox.
                </p>
                <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 12l16-8-6 16-2.5-6.5z" />
                  </svg>
                  Post requirement
                </button>
              </section>
              <section aria-labelledby="requirements-h45" style={{ display: "flex", flexDirection: "column", gap: "4px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                  <h2 id="requirements-h45" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>My posts</h2>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "12px 0" }}>
                  <span style={{ flex: "none", display: "flex" }}>
                    <span style={{ width: "32px", height: "32px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M4 8l8-4 8 4v8l-8 4-8-4z" />
                        <path d="M4 8l8 4 8-4M12 12v8" />
                      </svg>
                    </span>
                  </span>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>2,000 cartons, 5-ply</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>6 quotes · lowest ₹17.80 / box</span>
                  </div>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Compare</button>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "12px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", display: "flex" }}>
                    <span style={{ width: "32px", height: "32px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M3 6h11v10H3zM14 9h4l3 3v4h-7" />
                        <circle cx="7" cy="17.5" r="1.8" />
                        <circle cx="17" cy="17.5" r="1.8" />
                      </svg>
                    </span>
                  </span>
                  <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14px", fontWeight: "500" }}>Delivery partner, Surat route</span>
                    <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>2 quotes</span>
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
