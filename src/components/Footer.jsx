// src/components/Footer.js
export default function Footer() {
  return (
    <footer>
      <div className="container footer-content">
        <div className="footer-section">
          <h3 style={{
            color: "brown"
          }}>AgriMarket</h3>
          <p style={{
            color: "green"
          }}>Empowering farmers. Connecting markets. Delivering freshness.</p>
        </div>
        <div className="footer-section">
          <h3 style={{
            color: "brown"
          }}>Quick Links</h3>
          <a href="#about" style={{ color: "green" }}>About</a><br />
          <a href="#marketplace" style={{ color: "green" }}>Marketplace</a><br />
          <a href="#contact" style={{ color: "green" }}>Contact</a>
        </div>
      </div>
    </footer>
  );
}
