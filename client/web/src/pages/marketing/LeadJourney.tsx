// Generated from docs/designs by scripts/design2tsx.py. Sample data from the designs; src/mock.tsx makes
// the buttons work on it. Wire to the API by hand, then remove this screen from SCREENS in the script.
import { Mock } from '../../mock';

export default function LeadJourney() {
  return (
    <Mock className="dz min-h-0 flex-1 overflow-y-auto">
      <div style={{ boxSizing: "border-box", padding: "56px 64px", color: "#141414", display: "flex", flexDirection: "column", gap: "28px" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <span style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#5F5B55" }}>
            <svg width="14" height="14" viewBox="0 0 28 28" aria-hidden="true">
              <path d="M9 6l10 8-10 8" fill="none" stroke="#FF4D31" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            RaaS · how a lead moves
          </span>
          <h1 style={{ margin: "0", fontSize: "40px", fontWeight: "600", letterSpacing: "-0.02em" }}>Every lead ends up in one WhatsApp chat.</h1>
          <p style={{ margin: "0", maxWidth: "760px", fontSize: "15px", lineHeight: "1.55", color: "#5F5B55" }}>
            However a customer finds you, your WhatsApp agent replies first, then hands serious buyers to your team. Costs are Meta’s rates for India, paid by the business to Meta.
          </p>
        </div>
        <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <h2 style={{ margin: "0", fontSize: "20px", fontWeight: "600" }}>How the chat starts</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "200px 1fr 40px 1fr", gap: "14px", alignItems: "stretch" }}>
              <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: "4px" }}>
                <span style={{ fontSize: "15px", fontWeight: "600" }}>Taps “WhatsApp” on Google</span>
                <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Free to start: the customer messaged first</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "18px", borderRadius: "16px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE" }}>
                <span style={{ width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z" />
                  </svg>
                </span>
                <span style={{ fontSize: "15.5px", fontWeight: "600", lineHeight: "1.3" }}>Customer sends “Hi, price?”</span>
                <span style={{ fontSize: "13px", lineHeight: "1.5", color: "#5F5B55" }}>From your Google profile or Google ad</span>
              </div>
              <div style={{ display: "grid", placeItems: "center", color: "#6E6963", fontSize: "22px" }}>→</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "18px", borderRadius: "16px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE" }}>
                <span style={{ width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#141414", display: "grid", placeItems: "center" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FF4D31" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 5h16v11H9l-5 4z" />
                  </svg>
                </span>
                <span style={{ fontSize: "15.5px", fontWeight: "600", lineHeight: "1.3" }}>Agent replies in 20 seconds</span>
                <span style={{ fontSize: "13px", lineHeight: "1.5", color: "#5F5B55" }}>Normal reply</span>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "200px 1fr 40px 1fr", gap: "14px", alignItems: "stretch" }}>
              <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: "4px" }}>
                <span style={{ fontSize: "15px", fontWeight: "600" }}>Calls you from Google</span>
                <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>One utility message, about ₹0.12</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "18px", borderRadius: "16px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE" }}>
                <span style={{ width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z" />
                  </svg>
                </span>
                <span style={{ fontSize: "15.5px", fontWeight: "600", lineHeight: "1.3" }}>Call ends</span>
                <span style={{ fontSize: "13px", lineHeight: "1.5", color: "#5F5B55" }}>Your team or AI call agent picks up</span>
              </div>
              <div style={{ display: "grid", placeItems: "center", color: "#6E6963", fontSize: "22px" }}>→</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "18px", borderRadius: "16px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE" }}>
                <span style={{ width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#141414", display: "grid", placeItems: "center" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FF4D31" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 5h16v11H9l-5 4z" />
                  </svg>
                </span>
                <span style={{ fontSize: "15.5px", fontWeight: "600", lineHeight: "1.3" }}>Agent sends catalogue on WhatsApp</span>
                <span style={{ fontSize: "13px", lineHeight: "1.5", color: "#5F5B55" }}>“Thanks for calling Nova Enterprises…”</span>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "200px 1fr 40px 1fr", gap: "14px", alignItems: "stretch" }}>
              <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: "4px" }}>
                <span style={{ fontSize: "15px", fontWeight: "600" }}>Fills a form on Google or website</span>
                <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>One message, ₹0.12 to ₹0.86</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "18px", borderRadius: "16px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE" }}>
                <span style={{ width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 3h8l4 4v14H6z" />
                    <path d="M14 3v4h4M9 12h6M9 16h6" />
                  </svg>
                </span>
                <span style={{ fontSize: "15.5px", fontWeight: "600", lineHeight: "1.3" }}>Form comes in</span>
                <span style={{ fontSize: "13px", lineHeight: "1.5", color: "#5F5B55" }}>Name, phone, what they need</span>
              </div>
              <div style={{ display: "grid", placeItems: "center", color: "#6E6963", fontSize: "22px" }}>→</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "18px", borderRadius: "16px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE" }}>
                <span style={{ width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#141414", display: "grid", placeItems: "center" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FF4D31" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 5h16v11H9l-5 4z" />
                  </svg>
                </span>
                <span style={{ fontSize: "15.5px", fontWeight: "600", lineHeight: "1.3" }}>Agent WhatsApps within a minute</span>
                <span style={{ fontSize: "13px", lineHeight: "1.5", color: "#5F5B55" }}>“Hi Hetal, got your enquiry for 400 bottles…”</span>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "200px 1fr 40px 1fr", gap: "14px", alignItems: "stretch" }}>
              <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: "4px" }}>
                <span style={{ fontSize: "15px", fontWeight: "600" }}>Replies to a bulk message</span>
                <span style={{ fontSize: "12.5px", color: "#5F5B55" }}>Bulk message already paid</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "18px", borderRadius: "16px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE" }}>
                <span style={{ width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 12l16-8-6 16-2.5-6.5z" />
                  </svg>
                </span>
                <span style={{ fontSize: "15.5px", fontWeight: "600", lineHeight: "1.3" }}>Customer taps “Talk to us”</span>
                <span style={{ fontSize: "13px", lineHeight: "1.5", color: "#5F5B55" }}>From the Christmas offer</span>
              </div>
              <div style={{ display: "grid", placeItems: "center", color: "#6E6963", fontSize: "22px" }}>→</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "18px", borderRadius: "16px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE" }}>
                <span style={{ width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#141414", display: "grid", placeItems: "center" }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FF4D31" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 5h16v11H9l-5 4z" />
                  </svg>
                </span>
                <span style={{ fontSize: "15.5px", fontWeight: "600", lineHeight: "1.3" }}>Agent picks up the chat</span>
                <span style={{ fontSize: "13px", lineHeight: "1.5", color: "#5F5B55" }}>Knows which offer they saw</span>
              </div>
            </div>
          </div>
        </section>
        <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <h2 style={{ margin: "0", fontSize: "20px", fontWeight: "600" }}>What happens next, every time</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "14px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "18px", borderRadius: "16px", background: "#141414", color: "#FFFFFF", border: "1px solid #141414" }}>
              <span style={{ width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#141414", display: "grid", placeItems: "center" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FF4D31" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 5h16v11H9l-5 4z" />
                </svg>
              </span>
              <span style={{ fontSize: "15.5px", fontWeight: "600", lineHeight: "1.3" }}>1. Agent asks 3 questions</span>
              <span style={{ fontSize: "13px", lineHeight: "1.5", color: "#CFCAC2" }}>What, how many, by when. Shares price and catalogue.</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "18px", borderRadius: "16px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE" }}>
              <span style={{ width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#E4F2EA", display: "grid", placeItems: "center" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B6B43" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="9" cy="8" r="3.5" />
                  <path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.4 3.5 5.2" />
                </svg>
              </span>
              <span style={{ fontSize: "15.5px", fontWeight: "600", lineHeight: "1.3" }}>2. Serious buyer goes to Sales</span>
              <span style={{ fontSize: "13px", lineHeight: "1.5", color: "#5F5B55" }}>Lead created with a summary. Stage: Qualified.</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "18px", borderRadius: "16px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE" }}>
              <span style={{ width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#FFE9E4", display: "grid", placeItems: "center" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#C2361D" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4.5 20c1-4 4-6 7.5-6s6.5 2 7.5 6" />
                </svg>
              </span>
              <span style={{ fontSize: "15.5px", fontWeight: "600", lineHeight: "1.3" }}>3. Your team takes over</span>
              <span style={{ fontSize: "13px", lineHeight: "1.5", color: "#5F5B55" }}>Priya gets the lead on her phone with the full chat.</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "18px", borderRadius: "16px", background: "#FFFFFF", color: "#141414", border: "1px solid #E7E4DE" }}>
              <span style={{ width: "40px", height: "40px", flex: "none", borderRadius: "10px", background: "#F1EEE9", display: "grid", placeItems: "center" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#141414" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 3h8l4 4v14H6z" />
                  <path d="M14 3v4h4M9 12h6M9 16h6" />
                </svg>
              </span>
              <span style={{ fontSize: "15.5px", fontWeight: "600", lineHeight: "1.3" }}>4. Quote and order</span>
              <span style={{ fontSize: "13px", lineHeight: "1.5", color: "#5F5B55" }}>Quote sent on WhatsApp. Order and invoice follow.</span>
            </div>
          </div>
        </section>
        <p style={{ margin: "0", fontSize: "13px", color: "#5F5B55" }}>
          Meta rates (Dec 2026, before 18% GST): marketing ₹0.8631, utility ₹0.115. Replies inside 24 hours: first 1,000 a month per number free, then charged per message.
        </p>
      </div>
    </Mock>
  );
}
