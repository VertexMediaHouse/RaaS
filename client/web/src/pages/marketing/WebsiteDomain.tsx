// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function WebsiteDomain() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "28px 32px 40px", minWidth: "0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: "16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12.5px", fontWeight: "500", color: "#6E6963" }}>Marketing · Website</span>
            <h1 style={{ margin: "0", fontWeight: "600", fontSize: "30px", letterSpacing: "-0.02em" }}>Domain</h1>
            <p style={{ margin: "0", fontSize: "14px", color: "#5F5B55" }}>
              Put your website on your own address. Your email keeps working as it is.
            </p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }} data-go="website">Back to Website</button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxWidth: "900px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))", gap: "12px" }}>
            <label style={{ display: "flex", alignItems: "flex-start", gap: "12px", padding: "16px", border: "2px solid #141414", borderRadius: "14px", cursor: "pointer" }}>
              <input type="radio" name="dom" defaultChecked style={{ width: "18px", height: "18px", marginTop: "2px", accentColor: "#141414" }} />
              <span style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", fontWeight: "600" }}>I already have a domain</span>
                <span style={{ fontSize: "13px", lineHeight: "1.45", color: "#5F5B55" }}>
                  Like novaenterprises.in, bought from GoDaddy, Hostinger or others.
                </span>
              </span>
            </label>
            <label style={{ display: "flex", alignItems: "flex-start", gap: "12px", padding: "16px", border: "1px solid #E7E4DE", borderRadius: "14px", cursor: "pointer" }}>
              <input type="radio" name="dom" style={{ width: "18px", height: "18px", marginTop: "2px", accentColor: "#141414" }} />
              <span style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", fontWeight: "600" }}>Buy a new domain</span>
                <span style={{ fontSize: "13px", lineHeight: "1.45", color: "#5F5B55" }}>Search and buy here. About ₹800 a year for .in.</span>
              </span>
            </label>
            <label style={{ display: "flex", alignItems: "flex-start", gap: "12px", padding: "16px", border: "1px solid #E7E4DE", borderRadius: "14px", cursor: "pointer" }}>
              <input type="radio" name="dom" style={{ width: "18px", height: "18px", marginTop: "2px", accentColor: "#141414" }} />
              <span style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "15px", fontWeight: "600" }}>Use a free address</span>
                <span style={{ fontSize: "13px", lineHeight: "1.45", color: "#5F5B55" }}>novaenterprises.raas.site. Good to start, change later.</span>
              </span>
            </label>
          </div>
          <section style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "24px", background: "#FFFFFF", border: "2px solid #141414", borderRadius: "18px" }}>
            <h2 style={{ margin: "0", fontSize: "19px", fontWeight: "600" }}>Connect novaenterprises.in</h2>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px" }}>
              <span style={{ flex: "1 1 260px", display: "flex", alignItems: "center", minHeight: "46px", padding: "0 14px", border: "1px solid #E2DED7", borderRadius: "10px", background: "#FAF9F7", fontSize: "15px" }}>novaenterprises.in</span>
              <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "1px solid #E2DED7", background: "#FFFFFF", color: "#141414", fontWeight: "500", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>Check</button>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px", padding: "16px", borderRadius: "12px", background: "#FAF9F7", border: "1px solid #EEEBE6" }}>
              <span style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                <span style={{ fontSize: "15px", fontWeight: "600" }}>Your domain is with GoDaddy</span>
                <span style={{ fontSize: "13.5px", color: "#5F5B55" }}>
                  Log in to GoDaddy once and we set everything up. Takes 1 minute.
                </span>
              </span>
              <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
                </svg>
                Connect with GoDaddy
              </button>
            </div>
            <details style={{ fontSize: "14px" }}>
              <summary style={{ cursor: "pointer", fontWeight: "600", minHeight: "32px" }}>Do it yourself instead (for your web person)</summary>
              <div style={{ marginTop: "10px" }}>
                <div style={{ overflowX: "auto" }}>
                  <table className="t" style={{ minWidth: "400px" }}>
                    <thead>
                      <tr>
                        <th scope="col" style={{ width: "16%" }}>Type</th>
                        <th scope="col" style={{ width: "20%" }}>Name</th>
                        <th scope="col" style={{ width: "64%" }}>Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <th scope="row" style={{ fontWeight: "500" }}>A</th>
                        <td>@</td>
                        <td>76.76.21.21</td>
                      </tr>
                      <tr>
                        <th scope="row" style={{ fontWeight: "500" }}>CNAME</th>
                        <td>www</td>
                        <td>sites.raas.in</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </details>
            <div>
              <span style={{ fontSize: "13.5px", fontWeight: "600" }}>Status</span>
              <div style={{ display: "flex", gap: "12px", alignItems: "flex-start", padding: "12px 0", borderTop: "1px solid #EEEBE6" }}>
                <span style={{ flex: "none", width: "26px", height: "26px", borderRadius: "50%", background: "#E4F2EA", display: "grid", placeItems: "center" }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </span>
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14.5px", fontWeight: "600" }}>Domain found</span>
                  <span style={{ fontSize: "13px", color: "#5F5B55" }}>novaenterprises.in · GoDaddy</span>
                </span>
              </div>
              <div style={{ display: "flex", gap: "12px", alignItems: "flex-start", padding: "12px 0", borderTop: "1px solid #EEEBE6" }}>
                <span style={{ flex: "none", width: "26px", height: "26px", borderRadius: "50%", background: "#E4F2EA", display: "grid", placeItems: "center" }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </span>
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14.5px", fontWeight: "600" }}>Pointing to RaaS</span>
                  <span style={{ fontSize: "13px", color: "#5F5B55" }}>Checked 2 minutes ago</span>
                </span>
              </div>
              <div style={{ display: "flex", gap: "12px", alignItems: "flex-start", padding: "12px 0", borderTop: "1px solid #EEEBE6" }}>
                <span style={{ flex: "none", width: "26px", height: "26px", borderRadius: "50%", background: "#FFF1E0", display: "grid", placeItems: "center" }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8A4B00" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  </svg>
                </span>
                <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <span style={{ fontSize: "14.5px", fontWeight: "600" }}>Secure (https) lock</span>
                  <span style={{ fontSize: "13px", color: "#5F5B55" }}>Usually ready within 30 minutes</span>
                </span>
              </div>
            </div>
          </section>
          <aside style={{ display: "flex", alignItems: "center", gap: "14px", padding: "18px 22px", borderRadius: "16px", background: "#141414", color: "#FFFFFF" }}>
            <span style={{ width: "44px", height: "44px", flex: "none", borderRadius: "50%", background: "#E3EDF7", color: "#1F5785", display: "grid", placeItems: "center", fontSize: "15.0px", fontWeight: "600" }}>PS</span>
            <div style={{ flex: "1", display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "15px", fontWeight: "600" }}>Stuck? Priya from RaaS will connect it for you.</span>
              <span style={{ fontSize: "13px", color: "#CFCAC2" }}>Share your GoDaddy login on a 10-minute call</span>
            </div>
            <button style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px", minHeight: "44px", padding: "0 16px", borderRadius: "10px", border: "0", background: "#FF4D31", color: "#141414", fontWeight: "600", fontFamily: "inherit", fontSize: "13.5px", whiteSpace: "nowrap", cursor: "pointer" }}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z" />
              </svg>
              Call me
            </button>
          </aside>
        </div>
      </div>
    </Mock>
  );
}
