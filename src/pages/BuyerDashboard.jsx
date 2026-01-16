// src/pages/BuyerDashboard.jsx
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API_BASE = process.env.REACT_APP_API_BASE || "http://localhost:5000";

// Convert DB path like "/uploads/xxx.jpg" -> "http://localhost:5000/uploads/xxx.jpg"
const toImg = (u) => (u ? (u.startsWith("http") ? u : `${API_BASE}${u}`) : "/default.jpg");

// ---- localStorage cart helpers (used only as fallback) ----
const cartKey = (email) => `cart:${email}`;
const getLSCart = (email) => {
  try { return JSON.parse(localStorage.getItem(cartKey(email)) || '{"items":[]}'); }
  catch { return { items: [] }; }
};
const setLSCart = (email, cart) => localStorage.setItem(cartKey(email), JSON.stringify(cart));
const countCartLS = (cart) => cart.items.reduce((a, i) => a + Number(i.quantity || 0), 0);

// ---- DB cart helper ----
const countCartDB = (cart) =>
  (cart?.items || []).reduce((a, i) => a + Number(i.quantity || 0), 0);

export default function BuyerDashboard() {
  const nav = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stats, setStats] = useState({ ordersPlaced: 0, itemsInCart: 0 });
  const [products, setProducts] = useState([]);
  const [cartCount, setCartCount] = useState(0);
  const [justAddedId, setJustAddedId] = useState(null); // for button feedback
  const [profileName, setProfileName] = useState("");

  // Use whichever your app saved; fallback to demo email
  const buyerEmail =
    (localStorage.getItem("userEmail") ||
      localStorage.getItem("email") ||
      "buyer@example.com").trim();

  useEffect(() => {
    let mounted = true;

    const safeJson = async (res) => {
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("application/json")) return res.json();
      const t = await res.text();
      try { return JSON.parse(t); } catch { throw new Error("Non-JSON response"); }
    };

    const load = async () => {
      try {
        setLoading(true);

        // --- Orders placed (DB) ---
        const oRes = await fetch(
          `${API_BASE}/orders?buyerEmail=${encodeURIComponent(buyerEmail)}`
        );
        const oJson = await safeJson(oRes);
        if (!oJson?.success) throw new Error(oJson?.message || "Failed to load orders");
        const ordersPlaced = Array.isArray(oJson.orders) ? oJson.orders.length : 0;

        // --- Items in cart (DB) ---
        const cRes = await fetch(
          `${API_BASE}/cart?buyerEmail=${encodeURIComponent(buyerEmail)}`
        );
        const cJson = await safeJson(cRes);
        if (!cJson?.success) throw new Error(cJson?.message || "Failed to load cart");
        const itemsInCart = countCartDB(cJson.cart);

        // --- Recommended products ---
        const pRes = await fetch(`${API_BASE}/products?onlyActive=true`);
        const pJson = await safeJson(pRes);
        if (!pJson?.success) throw new Error(pJson?.message || "Failed to load products");

        // --- Fetch profile name ---
        try {
          const profRes = await fetch(`${API_BASE}/profile/${encodeURIComponent(buyerEmail)}`);
          if (profRes.ok) {
            const profJson = await profRes.json();
            if (profJson?.success && profJson.profile?.fullName) {
              setProfileName(profJson.profile.fullName);
            }
          }
        } catch {
          // ignore profile fetch errors
        }

        if (!mounted) return;
        setStats({ ordersPlaced, itemsInCart });
        setCartCount(itemsInCart);
        setProducts(Array.isArray(pJson.products) ? pJson.products : []);
        setError("");
      } catch (err) {
        if (!mounted) return;
        // graceful fallback to LS cart if API not ready
        const lsCount = countCartLS(getLSCart(buyerEmail));
        setCartCount(lsCount);
        setStats((s) => ({ ...s, itemsInCart: lsCount }));
        setError(err.message || "Failed to fetch data");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    load();
    return () => { mounted = false; };
  }, [buyerEmail]);

  // Add to DB cart; fallback to localStorage if needed
  const addToCart = async (p) => {
    try {
      const res = await fetch(`${API_BASE}/cart/add`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buyerEmail,
          productId: p._id,
          quantity: 1,
        }),
      });
      const json = await res.json();
      if (json?.success && json.cart) {
        const qty = countCartDB(json.cart);
        setCartCount(qty);
        setStats((s) => ({ ...s, itemsInCart: qty }));
      } else {
        throw new Error(json?.message || "Cart add failed");
      }
    } catch (e) {
      // fallback to local storage
      const cart = getLSCart(buyerEmail);
      const idx = cart.items.findIndex((i) => i.productId === p._id);
      if (idx >= 0) cart.items[idx].quantity += 1;
      else {
        cart.items.push({
          productId: p._id,
          name: p.name,
          unit: p.unit,
          pricePerUnit: p.pricePerUnit,
          imageUrl: p.imageUrl,
          quantity: 1,
        });
      }
      setLSCart(buyerEmail, cart);
      const qty = countCartLS(cart);
      setCartCount(qty);
      setStats((s) => ({ ...s, itemsInCart: qty }));
    } finally {
      // show quick visual feedback on button
      setJustAddedId(p._id);
      setTimeout(() => setJustAddedId(null), 1000);
    }
  };

  const logout = (e) => { e.preventDefault(); alert("Logged out successfully!"); nav("/login"); };

  if (loading) {
    return (
      <div className="container dashboard">
        <p style={{ textAlign: "center", marginTop: 48 }}>Loading…</p>
      </div>
    );
  }

  return (
    <div className="container dashboard">
      <aside className="sidebar">
        <div className="sb-header">
          <div className="sb-icon">🛍️</div>
          <div>
            <h3>Buyer Menu</h3>
            <p>{profileName || buyerEmail}</p>
          </div>
        </div>
        <nav className="sb-nav">
          <Link to="/buyer" aria-current="page">🏠 Dashboard</Link>
          <Link to="/marketplace">🧺 Browse Products</Link>
          <Link to="/buyer/cart">🛒 Cart{cartCount ? ` (${cartCount})` : ""}</Link>
          <Link to="/buyer/orders">📑 My Orders</Link>
          <Link to="/buyer/messages">💬 Messages</Link>
          <Link to="/buyer/profile">👤 Profile</Link>
        </nav>
      </aside>

      <main className="main-content">
        <div className="header-row">
          <h2>Welcome, <span>{profileName || buyerEmail}</span></h2>
          <button className="btn" onClick={logout}>Logout</button>
        </div>

        {/* STATS */}
        <section className="stats">
          <div className="stat-card">
            <h3>{stats.ordersPlaced}</h3>
            <p>Orders Placed</p>
          </div>
          <div className="stat-card">
            <h3>{stats.itemsInCart}</h3>
            <p>Items in Cart</p>
          </div>
        </section>

        {/* RECOMMENDED */}
        <section className="card block">
          <div className="section-head">
            <h3>Recommended Products</h3>
          </div>

          {error && (
            <div role="alert" className="alert error">{error}</div>
          )}

          <div className="products">
            {products.length === 0 ? (
              <p className="muted">No products available at the moment.</p>
            ) : (
              products.map((p) => (
                <div className="product-card" key={p._id}>
                  <div
                    className="product-image"
                    style={{ backgroundImage: `url(${toImg(p.imageUrl)})` }}
                  />
                  <div className="product-info">
                    <h3>{p.name}</h3>
                    <p className="muted">{p.category}</p>
                    <p className="price">
                      ₹{p.pricePerUnit} / {p.unit}
                    </p>
                    <button
                      className={`btn btn-primary ${justAddedId === p._id ? "added" : ""}`}
                      onClick={() => addToCart(p)}
                    >
                      {justAddedId === p._id ? "Added!" : "Add to Cart"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </main>

      {styles()}
    </div>
  );
}

/* === Styles copied from Farmer premium theme + your product grid === */
function styles() {
  return (
    <style>{`
  /* ========= Theme tokens ========= */
  :root {
    --primary: #2f8d46;
    --primary-strong: #267b3d;

    --surface-page: #f9fbf9;
    --surface-1: #ffffff;
    --surface-2: #f9fdf9;

    --border-soft: #e4e7e6;
    --border-subtle: #d1e7d4;

    --text-primary: #0f172a;
    --text-strong: #1b4d2f;
    --text-muted: #6b7280;
    --text-soft: #4b6b52;

    --shadow-sm: 0 6px 18px rgba(0,0,0,0.05);
    --shadow-md: 0 8px 20px rgba(0,0,0,0.06);

    --accent-1: #c7f9cc;
    --accent-2: #e9fce6;
    --accent-nav-bg: #f9fdf9;
    --accent-nav-hover: #dff7e0;
    --accent-nav-active: #c6f5cc;

    --error-text: #b00020;
    --error-bg: #fde7ea;
    --error-border: #f5c2c7;
  }

  :root[data-theme="dark"] {
    --primary: #4ccb79;
    --primary-strong: #27a65b;

    --surface-page: #0b1220;
    --surface-1: #0f172a;
    --surface-2: #111c2f;

    --border-soft: rgba(255,255,255,0.14);
    --border-subtle: rgba(255,255,255,0.12);

    --text-primary: #e6eaf5;
    --text-strong: #c7f9cc;
    --text-muted: #aab3c2;
    --text-soft: #b5d2bf;

    --shadow-sm: 0 10px 22px rgba(0,0,0,0.45);
    --shadow-md: 0 14px 30px rgba(0,0,0,0.5);

    --accent-1: color-mix(in oklab, #2f8d46 20%, transparent);
    --accent-2: color-mix(in oklab, #2f8d46 10%, transparent);
    --accent-nav-bg: color-mix(in oklab, #2f8d46 6%, transparent);
    --accent-nav-hover: color-mix(in oklab, #2f8d46 16%, transparent);
    --accent-nav-active: color-mix(in oklab, #2f8d46 24%, transparent);

    --error-text: #ffb5c0;
    --error-bg: color-mix(in oklab, #b00020 26%, transparent);
    --error-border: color-mix(in oklab, #ff6b81 40%, transparent);
  }

  /* ========= Layout ========= */
  .dashboard {
    display: grid;
    grid-template-columns: 260px 1fr;
    gap: 18px;
    padding: 18px;
    background: var(--surface-page);
    min-height: 100vh;
    transition: background-color .2s ease;
  }

  .sidebar {
    background: var(--surface-1);
    border-radius: 16px;
    box-shadow: var(--shadow-md);
    border: 1px solid var(--border-soft);
    padding: 16px;
    transition: background-color .2s, border-color .2s, box-shadow .2s;
  }

  .sb-header {
    display: flex;
    align-items: center;
    gap: 12px;
    background: linear-gradient(135deg, var(--accent-1), var(--accent-2));
    border-radius: 12px;
    padding: 10px 12px;
    margin-bottom: 16px;
  }
  .sb-icon { font-size: 24px; }
  .sb-header h3 { margin: 0; font-weight: 700; color: var(--text-strong); }
  .sb-header p { margin: 0; color: var(--text-soft); font-size: 13px; }

  .sb-nav { display: flex; flex-direction: column; gap: 10px; }
  .sb-nav a {
    padding: 10px 12px;
    background: var(--accent-nav-bg);
    border-radius: 10px;
    border: 1px solid var(--border-subtle);
    color: var(--primary);
    font-weight: 600;
    text-decoration: none;
    transition: all 0.2s ease;
  }
  .sb-nav a:hover {
    background: var(--accent-nav-hover);
    border-color: color-mix(in oklab, var(--primary) 30%, var(--border-subtle));
  }
  .sb-nav a[aria-current="page"] {
    background: var(--accent-nav-active);
    border-color: color-mix(in oklab, var(--primary) 45%, var(--border-subtle));
    color: color-mix(in oklab, var(--primary) 90%, var(--text-primary));
  }

  .main-content {
    background: var(--surface-1);
    border-radius: 16px;
    padding: 20px;
    box-shadow: var(--shadow-sm);
    transition: background-color .2s, box-shadow .2s;
  }

  .header-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
  .btn {
    background: var(--primary); color: #fff; border: none; padding: 8px 12px; border-radius: 8px; cursor: pointer; font-weight: 600;
    transition: filter .15s ease, transform .15s ease;
  }
  .btn:hover { filter: brightness(1.05); transform: translateY(-1px); }

  /* ========= Stats ========= */
  .stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 16px; margin-bottom: 28px;
  }
  .stat-card {
    background: linear-gradient(145deg, color-mix(in oklab, var(--surface-1) 92%, var(--accent-2)), var(--surface-1));
    border: 1px solid color-mix(in oklab, var(--border-subtle) 70%, transparent);
    border-radius: 14px; padding: 16px; text-align: center;
    box-shadow: var(--shadow-sm); transition: transform 0.15s ease, border-color .2s ease;
  }
  .stat-card:hover { transform: translateY(-2px); }
  .stat-card h3 { margin: 0; color: var(--primary); font-size: 24px; font-weight: 700; }
  .stat-card p { margin: 6px 0 0; font-size: 14px; color: var(--text-soft); }

  /* ========= Cards / alerts ========= */
  .section-head { display:flex; justify-content:space-between; align-items:center; margin-bottom: 10px; }
  .card.block {
    background: var(--surface-1);
    border: 1px solid var(--border-soft);
    border-radius: 14px;
    padding: 14px;
    box-shadow: var(--shadow-sm);
  }
  .alert.error { color: var(--error-text); background: var(--error-bg); border:1px solid var(--error-border); padding:10px 12px; border-radius:8px; margin: 10px 0; }

  /* ========= Product grid (your original visuals preserved) ========= */
  .products{
    display:grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap:16px;
  }
  .product-card{
    border:1px solid var(--border-soft); border-radius:12px; overflow:hidden;
    background: var(--surface-1); display:flex; flex-direction:column;
    transition: background-color .2s ease, border-color .2s ease, color .2s ease;
  }
  .product-image{ height:150px; background-size:cover; background-position:center; }
  .product-info{ padding:10px; display:flex; flex-direction:column; gap:6px; }
  .muted{ color: var(--text-muted); }
  .price{ color: var(--primary); font-weight:600; }

  /* ========= Responsive ========= */
  @media (max-width: 900px) {
    .dashboard { grid-template-columns: 1fr; }
    .sidebar { display: none; }
  }
`}</style>
  );
}