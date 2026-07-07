import { useEffect } from 'react';

function TermsAndConditions({ onNavigate }) {
  useEffect(() => {
    document.title = "Terms & Conditions | Triventa Exports";
  }, []);

  return (
    <div className="legal-page-container animate-fade-in">
      <header className="legal-header">
        <div className="legal-header-content">
          <div className="logo-container">
            <span className="logo-image" aria-label="Triventa Exports Logo" role="img"></span>
            <span className="logo-text">TRIVENTA EXPORTS</span>
          </div>
          <button type="button" className="legal-back-btn" onClick={() => onNavigate('/')}>
            ← Back to Home
          </button>
        </div>
      </header>

      <main className="legal-content-wrapper">
        <h1 className="legal-title">Terms of Service / Terms &amp; Conditions</h1>
        <p className="legal-last-updated">Last Updated: June 23, 2026</p>

        <section className="legal-section-block">
          <h2>1. Acceptance of Terms</h2>
          <p>
            By accessing or using TRIVENTA EXPORTS PRIVATE LIMITED services, website, or business communications, you agree to comply with these Terms &amp; Conditions.
          </p>
        </section>

        <section className="legal-section-block">
          <h2>2. Business Nature</h2>
          <p>
            TRIVENTA EXPORTS PRIVATE LIMITED is engaged in the export of green coffee beans and related agricultural commodities from India to international buyers.
          </p>
        </section>

        <section className="legal-section-block">
          <h2>3. Product Information</h2>
          <p>
            All product specifications, grades, quality descriptions, moisture levels, packing details, and shipment timelines are subject to availability, crop conditions, and mutual agreement. Minor variations may occur due to agricultural and natural factors.
          </p>
        </section>

        <section className="legal-section-block">
          <h2>4. Quotations &amp; Pricing</h2>
          <ul className="terms-list">
            <li>All quotations are subject to change without prior notice unless contractually agreed.</li>
            <li>Prices may vary based on market conditions, logistics, exchange rates, and availability.</li>
            <li>Final pricing will be confirmed through Proforma Invoice or Purchase Agreement.</li>
          </ul>
        </section>

        <section className="legal-section-block">
          <h2>5. Orders &amp; Advance Payment</h2>
          <ul className="terms-list">
            <li>Order processing begins only after receipt of the agreed advance payment.</li>
            <li>Once advance payment is received and export preparation has commenced, cancellation requests will not be accepted.</li>
            <li>Advance payments are non-refundable after order confirmation and procurement initiation.</li>
          </ul>
        </section>

        <section className="legal-section-block">
          <h2>6. Shipment &amp; Delivery</h2>
          <ul className="terms-list">
            <li>Delivery schedules are estimated timelines only.</li>
            <li>Delays caused by customs, ports, shipping lines, force majeure events, government restrictions, weather conditions, or international logistics issues shall not be considered a breach of contract.</li>
          </ul>
        </section>

        <section className="legal-section-block">
          <h2>7. Buyer Responsibilities</h2>
          <p>Buyers are responsible for:</p>
          <ul className="terms-list">
            <li>Import permits and local compliance</li>
            <li>Customs clearance in destination country</li>
            <li>Payment of duties, taxes, and local charges</li>
            <li>Ensuring compliance with local food import regulations</li>
          </ul>
        </section>

        <section className="legal-section-block">
          <h2>8. Inspection &amp; Claims</h2>
          <p>
            Buyers must inspect goods upon arrival. Any claims related to quality, quantity, or packaging must be submitted in writing within 7 days of delivery along with supporting evidence.
          </p>
        </section>

        <section className="legal-section-block">
          <h2>9. Intellectual Property</h2>
          <p>
            All website content including logos, branding, text, images, and business materials belong to TRIVENTA EXPORTS PRIVATE LIMITED and may not be copied or reused without written permission.
          </p>
        </section>

        <section className="legal-section-block">
          <h2>10. Limitation of Liability</h2>
          <p>
            TRIVENTA EXPORTS PRIVATE LIMITED shall not be liable for indirect or consequential damages, loss of profits or business interruption, delays beyond reasonable control, port congestion, shipping delays, or regulatory restrictions. Maximum liability shall not exceed the invoice value of the goods supplied.
          </p>
        </section>

        <section className="legal-section-block">
          <h2>11. Force Majeure</h2>
          <p>
            We shall not be held responsible for delays or failure caused by events beyond reasonable control including natural disasters, war, government actions, pandemic restrictions, port closures, or transportation disruptions.
          </p>
        </section>

        <section className="legal-section-block">
          <h2>12. Governing Law &amp; Jurisdiction</h2>
          <p>
            These Terms shall be governed by the laws of India. Any disputes arising shall be subject to the exclusive jurisdiction of the courts located in Mangalore, Karnataka, India.
          </p>
        </section>

        <section className="legal-section-block">
          <h2>13. Modifications</h2>
          <p>
            We reserve the right to modify these Terms at any time without prior notice. Continued use of the website or services constitutes acceptance of updated Terms.
          </p>
        </section>

        <section className="legal-section-block">
          <h2>14. Contact Information</h2>
          <div className="legal-contact-card">
            <p><strong>TRIVENTA EXPORTS PRIVATE LIMITED</strong></p>
            <p>Rathna, Mangalanagara, Natekal, Manjanady, Ullal, Mangalore &ndash; 575018, Karnataka, India</p>
            <p>Email: <a href="mailto:info@triventa.com">info@triventa.com</a></p>
            <p>Phone: <a href="tel:+919148025018">+91 91480 25018</a></p>
            <p>Website: <a href="https://triventaexports.com" target="_blank" rel="noreferrer">triventaexports.com</a></p>
          </div>
        </section>
      </main>

      <footer className="legal-footer">
        <p className="copyright">&copy; 2026 Triventa Exports Private Limited. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default TermsAndConditions;
