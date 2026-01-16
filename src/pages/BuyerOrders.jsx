// src/pages/BuyerOrders.jsx
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API_BASE = process.env.REACT_APP_API_BASE || "http://localhost:5000";

export default function BuyerOrders() {
  const nav = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  // lightweight cache of my reviews keyed by `${orderId}|${productId}`
  const [myReviews, setMyReviews] = useState({}); // { key: { rating, comment } }
  const [posting, setPosting] = useState({});     // { key: true/false }

  const buyerEmail =
    (localStorage.getItem("userEmail") ||
      localStorage.getItem("email") ||
      "buyer@example.com").trim();

  useEffect(() => {
    let alive = true;
    const fetchOrders = async () => {
      try {
        const res = await fetch(
          `${API_BASE}/orders?buyerEmail=${encodeURIComponent(buyerEmail)}`
        );
        const data = await res.json();
        if (!data.success) throw new Error(data.message || "Failed to load orders");
        if (alive) setOrders(Array.isArray(data.orders) ? data.orders : []);
      } catch (e) {
        if (alive) setErr(e.message || "Failed to load orders");
      } finally {
        if (alive) setLoading(false);
      }
    };
    fetchOrders();
    return () => { alive = false; };
  }, [buyerEmail]);

  // Prefetch existing reviews (best-effort) once orders arrive
  useEffect(() => {
    let alive = true;
    const go = async () => {
      const pairs = [];
      for (const o of orders) {
        for (const it of o.items || []) {
          if (!it?.productId) continue;
          pairs.push({ orderId: o._id, productId: it.productId });
        }
      }
      // avoid spamming server; fetch one-by-one (low volume UI)
      const out = {};
      for (const p of pairs) {
        try {
          const qs = new URLSearchParams({
            buyerEmail, productId: p.productId, orderId: p.orderId
          }).toString();
          const res = await fetch(`${API_BASE}/reviews/my?${qs}`);
          const data = await res.json();
          if (data?.success && data?.review) {
            out[keyOf(p.orderId, p.productId)] = {
              rating: data.review.rating,
              comment: data.review.comment || ""
            };
          }
        } catch {}
      }
      if (alive) setMyReviews(prev => ({ ...prev, ...out }));
    };
    if (orders.length) go();
    return () => { alive = false; };
  }, [orders, buyerEmail]);

  const logout = () => {
    localStorage.removeItem("userEmail");
    localStorage.removeItem("userRole");
    nav("/login", { replace: true });
  };

  const submitReview = async ({ orderId, productId, rating, comment }) => {
    const key = keyOf(orderId, productId);
    setPosting(p => ({ ...p, [key]: true }));
    try {
      const res = await fetch(`${API_BASE}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ buyerEmail, orderId, productId, rating, comment }),
      });
      const data = await res.json();
      if (!data.success) {
        alert(data.message || "Failed to submit review");
        return;
      }
      setMyReviews(m => ({ ...m, [key]: { rating, comment } }));
    } catch (e) {
      alert("Failed to submit review");
    } finally {
      setPosting(p => ({ ...p, [key]: false }));
    }
  };

  return (
    <div className="container dashboard">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sb-header">
          <div className="sb-icon">🛍️</div>
          <div>
            <h3>Buyer Menu</h3>
            <p>{buyerEmail}</p>
          </div>
        </div>
        <nav className="sb-nav">
          <Link to="/buyer">🏠 Dashboard</Link>
          <Link to="/marketplace">🧺 Browse Products</Link>
          <Link to="/buyer/cart">🛒 Cart</Link>
          <Link to="/buyer/orders" aria-current="page">📑 My Orders</Link>
          <Link to="/buyer/messages">💬 Messages</Link>
          <Link to="/buyer/profile">👤 Profile</Link>
        </nav>
      </aside>

      {/* Main */}
      <main className="main-content">
        <div className="header-row">
          <h2>My Orders</h2>
          <button className="btn" onClick={logout}>Logout</button>
        </div>

        <p className="muted">Track all your purchases, and share feedback with farmers.</p>

        {err && <div role="alert" className="alert error">{err}</div>}

        {loading ? (
          <div className="order-grid">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="order-card skeleton">
                <div className="sk-line lg" />
                <div className="sk-line md" />
              </div>
            ))}
          </div>
        ) : orders.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="order-grid">
            {orders.map((o) => {
              // pick a farmer for deep-linking Support button (first item's farmer)
              const farmerEmail =
                (o.items && o.items.find(it => it?.farmerEmail)?.farmerEmail) ||
                (o.items && o.items[0]?.farmerEmail) ||
                "";

              const supportQuery = farmerEmail
                ? `?peer=${encodeURIComponent(farmerEmail)}&orderId=${encodeURIComponent(o._id)}`
                : "";

              return (
                <article key={o._id} className="order-card">
                  <div className="order-head">
                    <div className="order-title">
                      <h4>Order #{shortId(o._id)}</h4>
                      <span className="pill pill-success">Ordered</span>
                    </div>
                    <div className="order-meta">
                      Placed on {o.createdAt ? formatDate(o.createdAt) : "—"}
                    </div>
                  </div>

                  <div className="order-items">
                    {(o.items || []).map((it, idx) => {
                      const productId = it.productId; // present from API at order creation
                      const key = keyOf(o._id, productId);
                      const existing = myReviews[key];

                      return (
                        <div className="order-item" key={idx}>
                          <div className="order-img">
                            <img
                              src={
                                it.imageUrl
                                  ? (it.imageUrl.startsWith("http")
                                    ? it.imageUrl
                                    : `${API_BASE}${it.imageUrl}`)
                                  : "/default.jpg"
                              }
                              alt={it.name}
                            />
                          </div>
                          <div className="item-details">
                            <div className="item-name">{it.name}</div>
                            <div className="item-meta">
                              {it.quantity} {it.unit} @ ₹{it.pricePerUnit}
                            </div>

                            {/* --- Review form per item --- */}
                            {productId ? (
                              <ReviewForm
                                disabled={!!existing}
                                defaultValue={existing}
                                loading={!!posting[key]}
                                onSubmit={(r) =>
                                  submitReview({
                                    orderId: o._id,
                                    productId,
                                    rating: r.rating,
                                    comment: r.comment
                                  })
                                }
                              />
                            ) : (
                              <div className="muted" style={{ fontSize: 12 }}>
                                (Product ID missing — cannot review)
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="order-foot">
                    <div className="total">
                      <span>Total</span>
                      <strong>₹{Number(o.totalAmount || 0).toLocaleString("en-IN")}</strong>
                    </div>
                    <div className="actions">
                      <Link
                        to={`/buyer/messages${supportQuery}`}
                        className="btn ghost"
                        title={farmerEmail ? `Message ${farmerEmail}` : "Open Messages"}
                      >
                        Support
                      </Link>
                      <Link to="/marketplace" className="btn">Reorder</Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {styles()}
    </div>
  );
}

/* ---------- Small components ---------- */
function ReviewForm({ disabled, defaultValue, loading, onSubmit }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(defaultValue?.rating || 0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(defaultValue?.comment || "");

  useEffect(() => {
    if (defaultValue) {
      setRating(defaultValue.rating || 0);
      setComment(defaultValue.comment || "");
    }
  }, [defaultValue]);

  if (disabled && !open) {
    return (
      <div className="review-row">
        <Stars value={rating} readOnly />
        <span className="muted" style={{ marginLeft: 8, fontSize: 12 }}>
          You’ve reviewed this item{comment ? ": " + truncate(comment, 48) : ""}.
        </span>
        <button className="btn ghost" style={{ marginLeft: 8 }} onClick={() => setOpen(true)}>
          Edit
        </button>
      </div>
    );
  }

  return (
    <div className="review-box">
      <button
        className="btn ghost"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        disabled={loading}
      >
        {open ? "Close" : (disabled ? "Edit review" : "Write a review")}
      </button>

      {open && (
        <div className="review-form">
          <div className="star-row">
            {[1,2,3,4,5].map((n) => (
              <button
                key={n}
                className="star-btn"
                type="button"
                onMouseEnter={() => setHover(n)}
                onMouseLeave={() => setHover(0)}
                onClick={() => setRating(n)}
                aria-label={`${n} star${n>1?"s":""}`}
              >
                <Star filled={(hover || rating) >= n} />
              </button>
            ))}
            <span className="muted" style={{ marginLeft: 8, fontSize: 12 }}>
              {rating ? `${rating}/5` : "Select rating"}
            </span>
          </div>

          <textarea
            className="review-text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share something helpful for other buyers…"
            rows={3}
          />

          <div style={{ display: "flex", gap: 8 }}>
            <button
              className="btn"
              disabled={loading || rating < 1}
              onClick={() => onSubmit({ rating, comment: comment.trim() })}
            >
              {loading ? "Saving…" : "Submit review"}
            </button>
            {disabled && (
              <button className="btn ghost" onClick={() => setOpen(false)}>Cancel</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Stars({ value = 0, readOnly = false }) {
  return (
    <span style={{ display: "inline-flex", gap: 2, verticalAlign: "middle" }}>
      {[1,2,3,4,5].map((n) => (
        <span key={n} aria-hidden="true" style={{ lineHeight: 1 }}>
          <Star filled={value >= n} />
        </span>
      ))}
      <span className="sr-only">{value} out of 5</span>
    </span>
  );
}

function Star({ filled }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"}
      stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
    </svg>
  );
}

/* ---------- Helpers ---------- */
function keyOf(orderId, productId) { return `${orderId}|${productId}`; }
function truncate(s="", n=48) { return s.length > n ? s.slice(0, n-1) + "…" : s; }

function shortId(id = "") {
  return String(id).slice(-6).toUpperCase();
}
function formatDate(ts) {
  const d = new Date(ts);
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const date = d.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" });
  return `${date} · ${time}`;
}
function EmptyState() {
  return (
    <div className="empty">
      <div className="empty-emoji">📭</div>
      <h3>No orders yet</h3>
      <p className="muted">Your past orders will appear here once you make a purchase.</p>
      <Link to="/marketplace" className="btn">Browse Products</Link>
    </div>
  );
}

/* ---------- Dark-Mode Compatible Styles ---------- */
function styles() {
  return (
    <style>{`
  /* Theme Tokens */
  :root {
    --primary: #2f8d46;
    --primary-strong: #267b3d;

    --surface-page: #f9fbf9;
    --surface-1: #ffffff;
    --surface-2: #f6faf7;

    --border-soft: #e4e7e6;
    --text-primary: #0f172a;
    --text-muted: #6b7280;
    --shadow-sm: 0 6px 18px rgba(0,0,0,0.05);
  }

  :root[data-theme="dark"] {
    --primary: #4ccb79;
    --primary-strong: #27a65b;
    --surface-page: #0b1220;
    --surface-1: #0f172a;
    --surface-2: #111c2f;
    --border-soft: rgba(255,255,255,0.14);
    --text-primary: #e6eaf5;
    --text-muted: #aab3c2;
    --shadow-sm: 0 8px 20px rgba(0,0,0,0.5);
  }

  /* Layout */
  .dashboard {
    display: grid;
    grid-template-columns: 260px 1fr;
    gap: 18px;
    padding: 18px;
    background: var(--surface-page);
    min-height: 100vh;
    transition: background-color .3s ease;
  }

  .sidebar {
    background: var(--surface-1);
    border-radius: 16px;
    box-shadow: var(--shadow-sm);
    border: 1px solid var(--border-soft);
    padding: 16px;
  }

  .sb-header {
    display: flex; align-items: center; gap: 12px;
    background: linear-gradient(135deg, var(--primary) 25%, var(--primary-strong) 90%);
    border-radius: 12px;
    padding: 10px 12px;
    margin-bottom: 16px;
    color: #fff;
  }
  .sb-header h3 { margin: 0; color: #fff; }
  .sb-header p { margin: 0; font-size: 13px; opacity: .9; }

  .sb-nav { display: flex; flex-direction: column; gap: 10px; }
  .sb-nav a {
    padding: 10px 12px;
    background: var(--surface-2);
    border-radius: 10px;
    border: 1px solid var(--border-soft);
    color: var(--primary);
    font-weight: 600;
    text-decoration: none;
    transition: all 0.2s ease;
  }
  .sb-nav a:hover {
    background: color-mix(in oklab, var(--primary) 12%, transparent);
  }
  .sb-nav a[aria-current="page"] {
    background: color-mix(in oklab, var(--primary) 20%, transparent);
    color: #fff;
  }

  .main-content {
    background: var(--surface-1);
    border-radius: 16px;
    padding: 20px;
    box-shadow: var(--shadow-sm);
  }

  .header-row {
    display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;
  }

  .btn {
    background: var(--primary);
    color: #fff;
    border: none;
    padding: 8px 12px;
    border-radius: 8px;
    cursor: pointer;
    transition: filter .15s ease, transform .15s ease;
  }
  .btn:hover { filter: brightness(1.1); transform: translateY(-1px); }
  .btn.ghost {
    background: transparent;
    color: var(--primary);
    border: 1px solid color-mix(in oklab, var(--primary) 60%, var(--border-soft));
  }

  .muted { color: var(--text-muted); }

  .alert.error {
    color: #ffb5b5;
    background: color-mix(in oklab, #b00020 20%, var(--surface-1));
    border: 1px solid color-mix(in oklab, #b00020 40%, transparent);
    padding: 10px;
    border-radius: 8px;
    margin: 10px 0;
  }

  /* Orders */
  .order-grid { display: grid; gap: 14px; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); }
  .order-card {
    background: var(--surface-1);
    border: 1px solid var(--border-soft);
    border-radius: 14px;
    padding: 14px;
    box-shadow: var(--shadow-sm);
    transition: background-color .3s ease;
  }

  .order-title { display: flex; justify-content: space-between; align-items: center; }
  .order-title h4 { margin: 0; color: var(--primary); }
  .order-meta { font-size: 13px; color: var(--text-muted); }

  .order-items { display: flex; flex-direction: column; gap: 10px; margin-top: 10px; }
  .order-item { display: flex; align-items: center; gap: 10px; }
  .order-img img {
    width: 60px; height: 60px;
    object-fit: cover;
    border-radius: 8px;
    border: 1px solid var(--border-soft);
    background: var(--surface-2);
  }
  .item-details { flex: 1; }
  .item-name { font-weight: 600; color: var(--text-primary); }
  .item-meta { font-size: 13px; color: var(--text-muted); }

  .order-foot {
    display: flex; justify-content: space-between; align-items: center;
    margin-top: 12px; padding-top: 10px;
    border-top: 1px dashed var(--border-soft);
  }

  .pill { background: color-mix(in oklab, var(--primary) 20%, transparent); color: var(--primary); padding: 4px 8px; border-radius: 999px; font-size: 12px; }

  .empty {
    text-align: center; padding: 30px; border: 1px dashed var(--border-soft);
    border-radius: 14px; background: var(--surface-1);
  }
  .empty-emoji { font-size: 40px; margin-bottom: 8px; }

  /* Review widgets */
  .review-row { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
  .review-box { margin-top: 8px; }
  .review-form { margin-top: 8px; display: grid; gap: 8px; }
  .review-text {
    width: 100%; padding: 8px; border-radius: 8px; border: 1px solid var(--border-soft);
    background: var(--surface-2); color: var(--text-primary);
  }
  .star-row { display: flex; align-items: center; gap: 2px; }
  .star-btn {
    background: transparent; border: none; padding: 2px; cursor: pointer; color: #f5b301;
  }
  .star-btn:disabled { cursor: default; opacity: .7; }

  @media (max-width: 900px) {
    .dashboard { grid-template-columns: 1fr; }
    .sidebar { display: none; }
  }
`}</style>
  );
}