// src/pages/Contact.js
export default function Contact() {
  return (
    <main className="container auth-container">
      <div className="auth-box">
        <h2>Contact Us</h2>
        <form onSubmit={(e) => { e.preventDefault(); alert("Message sent! (demo)"); }}>
          <div className="form-group">
            <label>Your Name</label>
            <input type="text" placeholder="Your full name" required />
          </div>
          <div className="form-group">
            <label>Email</label>
            <input type="email" placeholder="you@example.com" required />
          </div>
          <div className="form-group">
            <label>Message</label>
            <textarea placeholder="How can we help?" required />
          </div>
          <button className="btn btn-primary" type="submit">Send Message</button>
        </form>
      </div>
    </main>
  );
}
// From contact.html. :contentReference[oaicite:2]{index=2}
