// From docs/designs (scripts/design2tsx.py), wired to /api/marketing and /api/sites by hand. Not regenerated.
import { type MarketingSummary, useApi, useList } from '../../api';
import { ago } from '../../format';
import { type Submission, need } from './WebsiteForms';

export default function Website() {
  const n = useApi<MarketingSummary>('/marketing/summary').data?.website.enquiries;
  const subs = useList<Submission>('/sites/submissions?limit=8');
  return (
    <div className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Marketing</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Website</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Your own website, made and kept up to date by your agent. Every enquiry goes straight to Sales.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <div role="group" aria-label="Language" style={{ display: "flex", padding: "3px", border: "1px solid #E2DED7", borderRadius: "10px", background: "#FFFFFF" }}>
              <button aria-pressed="true" style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "#141414", color: "#FFFFFF", fontFamily: "inherit", fontSize: "13px", fontWeight: "500", cursor: "pointer" }}>English</button>
              <button style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "transparent", fontFamily: "inherit", fontSize: "13px", color: "#5F5B55", cursor: "pointer" }}>हिंदी</button>
              <button style={{ minHeight: "36px", padding: "0 12px", border: "0", borderRadius: "7px", background: "transparent", fontFamily: "inherit", fontSize: "13px", color: "#5F5B55", cursor: "pointer" }}>ગુજરાતી</button>
            </div>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }} onClick={() => (location.hash = '#/website-forms')}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 3h8l4 4v14H6z" />
                <path d="M14 3v4h4M9 12h6M9 16h6" />
              </svg>
              Forms
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }} onClick={() => (location.hash = '#/website-domain')}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
              </svg>
              Domain
            </button>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }} onClick={() => (location.hash = '#/website-edit')}>Edit website</button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <section aria-label="Summary" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "24px", padding: "28px 32px", borderRadius: "18px", background: "#141414", color: "#FFFFFF" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxWidth: "640px" }}>
              <span style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#CFCAC2" }}>
                <svg width="16" height="16" viewBox="0 0 28 28" aria-hidden="true">
                  <path d="M9 6l10 8-10 8" fill="none" stroke="#FF4D31" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                This month
              </span>
              <p style={{ margin: "0", fontSize: "30px", fontWeight: "600", lineHeight: "1.2", letterSpacing: "-0.01em" }}>
                {"Your website brought "}
                <span style={{ color: "#FF6A52" }}>{n ?? '—'} enquiries</span>
                {" this month. All of them are already in Sales."}
              </p>
              <p style={{ margin: "0", fontSize: "14px", lineHeight: "1.5", color: "#CFCAC2" }}>
                Every form sent on your website becomes a lead in Sales.
              </p>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "28px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "2px", minWidth: "110px" }}>
                <span style={{ fontSize: "34px", fontWeight: "600", color: "#FF6A52" }}>{n ?? '—'}</span>
                <span style={{ fontSize: "13px", color: "#EDEAE4" }}>enquiries</span>
              </div>
            </div>
          </section>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.5fr) minmax(0, 1fr)", gap: "20px", alignItems: "start" }}>
            <section aria-label="Your website" style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "20px", background: "#FFFFFF", border: "1px solid #E7E4DE", borderRadius: "18px" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{ fontSize: "18px", fontWeight: "600" }}>novaenterprises.in</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "4px 10px", borderRadius: "999px", background: "#E4F2EA", color: "#1B6B43", fontSize: "12.5px", fontWeight: "600", whiteSpace: "nowrap" }}>
                    <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#22985D" }} />
                    Live
                  </span>
                </span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z" />
                    </svg>
                    Open site
                  </button>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "34px", padding: "0 12px", borderRadius: "9px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "12.5px", whiteSpace: "nowrap", cursor: "pointer" }} onClick={() => (location.hash = '#/website-edit')}>Edit website</button>
                </div>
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
                <div style={{ height: "330px", overflow: "hidden" }}>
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
              <span style={{ fontSize: "13px", color: "#5F5B55" }}>
                Last change: Christmas banner added by your agent, 2 days ago · Domain and security renew automatically on 14 Mar
              </span>
            </section>
            <section aria-labelledby="website-webn" style={{ display: "flex", flexDirection: "column", padding: "22px 22px 8px", background: "#FFFFFF", border: "2px solid #141414", borderRadius: "18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", paddingBottom: "6px" }}>
                <h2 id="website-webn" style={{ margin: "0", fontSize: "20px", fontWeight: "600" }}>
                  {"Needs you "}
                  <span style={{ color: "#FF4D31" }}>· 1</span>
                </h2>
                <span style={{ fontSize: "13px", color: "#5F5B55" }}>About 30 seconds</span>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "14px", padding: "16px 0" }}>
                <span style={{ width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#FFE9E4", display: "grid", placeItems: "center" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#C2361D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="16" rx="2" />
                    <circle cx="9" cy="10" r="2" />
                    <path d="M21 16l-5-5-9 9" />
                  </svg>
                </span>
                <div style={{ flex: "1 1 220px", display: "flex", flexDirection: "column", gap: "3px" }}>
                  <span style={{ fontSize: "15px", fontWeight: "600" }}>New 1 L flask page is ready</span>
                  <span style={{ fontSize: "13.5px", lineHeight: "1.45", color: "#5F5B55" }}>
                    Your agent made it from Inventory: 4 colours, price ₹540, photos from your catalogue.
                  </span>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Preview</button>
                  <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #141414", background: "#141414", color: "#FFFFFF", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                    Make live
                  </button>
                </div>
              </div>
              <p style={{ margin: "0", padding: "12px 0 14px", borderTop: "1px solid #EEEBE6", fontSize: "13px", lineHeight: "1.5", color: "#5F5B55" }}>
                Your agent asks before adding new pages. Price and stock changes go live on their own.
              </p>
            </section>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 1fr)", gap: "20px", alignItems: "start" }}>
            <section aria-labelledby="website-h70" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "0", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px", padding: "18px 22px 14px" }}>
                <h2 id="website-h70" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Enquiries from your website</h2>
                <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>
                  <a href="#/leads" style={{ fontSize: "13.5px", fontWeight: "600", color: "#141414" }}>All leads in Sales →</a>
                </div>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table className="t" style={{ minWidth: "520px" }}>
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: "28%" }}>Who</th>
                      <th scope="col" style={{ width: "50%" }}>Asked about</th>
                      <th scope="col" style={{ width: "22%" }}>How</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subs.data?.map((s) => (
                      <tr key={s.id}>
                        <th scope="row" style={{ fontWeight: "500" }}>
                          <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                            <span style={{ fontWeight: "600" }}>{s.contact_name ?? 'Unknown'}</span>
                            <span style={{ fontSize: "12.5px", color: "#6E6963" }}>{ago(s.submitted_at)}</span>
                          </span>
                        </th>
                        <td>{need(s.data)}</td>
                        <td>
                          <span style={{ display: "inline-block", padding: "3px 9px", borderRadius: "999px", background: "#EFEDEA", color: "#4A4641", fontSize: "12px", fontWeight: "600", whiteSpace: "nowrap" }}>Form</span>
                        </td>
                      </tr>
                    ))}
                    {subs.data?.length === 0 && <tr><td colSpan={3} style={{ color: "#5F5B55" }}>No enquiries yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
            <section aria-labelledby="website-h69" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <h2 id="website-h69" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>What your agent did</h2>
                <div style={{ fontSize: "12.5px", color: "#6E6963", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontSize: "13px", color: "#5F5B55" }}>1–16 Dec</span>
                </div>
              </div>
              <div>
                <div style={{ display: "flex", gap: "12px", alignItems: "flex-start", padding: "13px 0" }}>
                  <span style={{ flex: "none", width: "28px", height: "28px", borderRadius: "50%", background: "#E4F2EA", display: "grid", placeItems: "center" }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14.5px", fontWeight: "500" }}>Updated 6 prices from your price list</span>
                    <span style={{ fontSize: "13px", color: "#5F5B55" }}>Same moment you changed them in Inventory</span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "12px", alignItems: "flex-start", padding: "13px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", width: "28px", height: "28px", borderRadius: "50%", background: "#E4F2EA", display: "grid", placeItems: "center" }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14.5px", fontWeight: "500" }}>Added a Christmas offer banner</span>
                    <span style={{ fontSize: "13px", color: "#5F5B55" }}>Removes itself on 1 Jan</span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "12px", alignItems: "flex-start", padding: "13px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", width: "28px", height: "28px", borderRadius: "50%", background: "#E4F2EA", display: "grid", placeItems: "center" }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14.5px", fontWeight: "500" }}>Shows your latest Google reviews</span>
                    <span style={{ fontSize: "13px", color: "#5F5B55" }}>4.6 stars, refreshed every day</span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "12px", alignItems: "flex-start", padding: "13px 0", borderTop: "1px solid #EEEBE6" }}>
                  <span style={{ flex: "none", width: "28px", height: "28px", borderRadius: "50%", background: "#E4F2EA", display: "grid", placeItems: "center" }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "14.5px", fontWeight: "500" }}>Made the site load in 1.4 seconds</span>
                    <span style={{ fontSize: "13px", color: "#5F5B55" }}>Photos compressed, was 4.2 seconds</span>
                  </div>
                </div>
              </div>
            </section>
          </div>
          <section aria-labelledby="website-h71" style={{ display: "flex", flexDirection: "column", gap: "0px", padding: "22px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE", borderRadius: "14px", overflow: "hidden", minWidth: "0" }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
              <h2 id="website-h71" style={{ margin: "0", fontSize: "18px", fontWeight: "600" }}>Autopilot</h2>
            </div>
            <p style={{ margin: "0 0 6px", fontSize: "13.5px", lineHeight: "1.5", color: "#5F5B55" }}>What your agent does on its own.</p>
            <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "15px 0", borderTop: "1px solid #EEEBE6" }}>
              <span style={{ width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 8l8-4 8 4v8l-8 4-8-4z" />
                  <path d="M4 8l8 4 8-4M12 12v8" />
                </svg>
              </span>
              <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "3px" }}>
                <span style={{ fontSize: "15px", fontWeight: "600" }}>Keep products and prices up to date</span>
                <span style={{ fontSize: "13.5px", lineHeight: "1.45", color: "#5F5B55" }}>
                  Reads from Inventory. Out-of-stock items show “Ask for date”.
                </span>
              </div>
              <button role="switch" aria-checked="true" aria-label="Keep products and prices up to date" style={{ position: "relative", flex: "none", width: "48px", height: "28px", border: "0", borderRadius: "999px", background: "#141414", cursor: "pointer" }}>
                <span style={{ position: "absolute", top: "3px", right: "3px", width: "22px", height: "22px", borderRadius: "50%", background: "#FFFFFF" }} />
              </button>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "15px 0", borderTop: "1px solid #EEEBE6" }}>
              <span style={{ width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="9" cy="8" r="3.5" />
                  <path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.4 3.5 5.2" />
                </svg>
              </span>
              <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "3px" }}>
                <span style={{ fontSize: "15px", fontWeight: "600" }}>Send every form to Sales</span>
                <span style={{ fontSize: "13.5px", lineHeight: "1.45", color: "#5F5B55" }}>
                  Creates the lead, assigns it, and your WhatsApp agent messages them within a minute.
                </span>
              </div>
              <button role="switch" aria-checked="true" aria-label="Send every form to Sales" style={{ position: "relative", flex: "none", width: "48px", height: "28px", border: "0", borderRadius: "999px", background: "#141414", cursor: "pointer" }}>
                <span style={{ position: "absolute", top: "3px", right: "3px", width: "22px", height: "22px", borderRadius: "50%", background: "#FFFFFF" }} />
              </button>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "15px 0", borderTop: "1px solid #EEEBE6" }}>
              <span style={{ width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <circle cx="9" cy="10" r="2" />
                  <path d="M21 16l-5-5-9 9" />
                </svg>
              </span>
              <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "3px" }}>
                <span style={{ fontSize: "15px", fontWeight: "600" }}>Update offers and banners</span>
                <span style={{ fontSize: "13.5px", lineHeight: "1.45", color: "#5F5B55" }}>
                  From your WhatsApp and Google offers. Asks before adding new pages.
                </span>
              </div>
              <button role="switch" aria-checked="true" aria-label="Update offers and banners" style={{ position: "relative", flex: "none", width: "48px", height: "28px", border: "0", borderRadius: "999px", background: "#141414", cursor: "pointer" }}>
                <span style={{ position: "absolute", top: "3px", right: "3px", width: "22px", height: "22px", borderRadius: "50%", background: "#FFFFFF" }} />
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
