// src/pages/Cart.jsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";

const API_BASE = process.env.REACT_APP_API_BASE || "http://localhost:5000";
const toImg = (u) => (u ? (u.startsWith("http") ? u : `${API_BASE}${u}`) : "/default.jpg");

// ---- LocalStorage helpers (fallback only) ----
const cartKey = (email) => `cart:${email}`;
const getLSCart = (email) => {
  try { return JSON.parse(localStorage.getItem(cartKey(email)) || '{"items":[]}'); }
  catch { return { items: [] }; }
};
const setLSCart = (email, cart) => localStorage.setItem(cartKey(email), JSON.stringify(cart));

// Normalize DB cart with populated productId -> flat shape for UI
const normalizeDbCart = (dbCart) => {
  const items = Array.isArray(dbCart?.items) ? dbCart.items : [];
  return {
    items: items.map((it) => {
      const p = it.productId || {};
      return {
        productId: p._id || it.productId,
        quantity: Number(it.quantity || 1),
        name: p.name ?? it.name ?? "Item",
        unit: p.unit ?? it.unit ?? "",
        pricePerUnit: Number(p.pricePerUnit ?? it.pricePerUnit ?? 0),
        imageUrl: p.imageUrl ?? it.imageUrl ?? "",
      };
    }),
  };
};

export default function Cart() {
  const nav = useNavigate();
  const buyerEmail =
    (localStorage.getItem("userEmail") || localStorage.getItem("email") || "buyer@example.com").trim();

  const [cart, setCart] = useState({ items: [] });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [bumpId, setBumpId] = useState(null);
  const [syncingId, setSyncingId] = useState(null);
  const [placing, setPlacing] = useState(false); // NEW: placing order state

  // ---- Load cart (DB first, LS fallback) ----
  useEffect(() => {
    let ok = true;
    (async () => {
      try {
        setLoading(true);
        setErr("");
        const res = await fetch(`${API_BASE}/cart?buyerEmail=${encodeURIComponent(buyerEmail)}`);
        const json = await res.json();
        if (!json?.success) throw new Error(json?.message || "Failed to fetch cart");
        if (!ok) return;
        setCart(normalizeDbCart(json.cart || { items: [] }));
      } catch (e) {
        if (!ok) return;
        const lsCart = getLSCart(buyerEmail);
        setCart(lsCart);
        setErr(e.message || "Could not reach cart API — showing local cart.");
      } finally {
        if (ok) setLoading(false);
      }
    })();
    return () => { ok = false; };
  }, [buyerEmail]);

  const total = useMemo(
    () => cart.items.reduce((sum, i) => sum + Number(i.quantity || 0) * Number(i.pricePerUnit || 0), 0),
    [cart]
  );
  const itemsCount = useMemo(
    () => cart.items.reduce((sum, i) => sum + Number(i.quantity || 0), 0),
    [cart]
  );

  // ---- Mutations (optimistic) ----
  const updateQty = async (id, delta) => {
    const current = cart.items.find((i) => i.productId === id);
    if (!current) return;
    const nextQty = Math.max(1, Number(current.quantity || 1) + delta);

    // optimistic UI
    setCart((prev) => ({
      ...prev,
      items: prev.items.map((i) => (i.productId === id ? { ...i, quantity: nextQty } : i)),
    }));
    setBumpId(id);
    setTimeout(() => setBumpId(null), 260);

    // background sync
    setSyncingId(id);
    try {
      const res = await fetch(`${API_BASE}/cart/update`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ buyerEmail, productId: id, quantity: nextQty }),
      });
      const json = await res.json();
      if (json?.success && json.cart) {
        setCart(normalizeDbCart(json.cart));
      } else {
        throw new Error(json?.message || "Update failed");
      }
    } catch {
      const ls = getLSCart(buyerEmail);
      const idx = ls.items.findIndex((i) => i.productId === id);
      if (idx >= 0) ls.items[idx].quantity = nextQty;
      setLSCart(buyerEmail, ls);
    } finally {
      setSyncingId(null);
    }
  };

  const removeItem = async (id) => {
    // optimistic
    setCart((prev) => ({ ...prev, items: prev.items.filter((i) => i.productId !== id) }));
    setSyncingId(id);
    try {
      await fetch(`${API_BASE}/cart/remove`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ buyerEmail, productId: id }),
      });
    } catch {
      const ls = getLSCart(buyerEmail);
      const next = { items: ls.items.filter((i) => i.productId !== id) };
      setLSCart(buyerEmail, next);
      setCart(next);
    } finally {
      setSyncingId(null);
    }
  };

  const clearCart = async () => {
    setCart({ items: [] });
    try {
      await fetch(`${API_BASE}/cart/clear`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ buyerEmail }),
      });
    } catch {
      setLSCart(buyerEmail, { items: [] });
    }
  };

  // ---- Place order with loader overlay ----
  const placeOrder = async () => {
    try {
      if (cart.items.length === 0 || placing) return;
      setPlacing(true);

      const body = {
        buyerEmail,
        items: cart.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      };

      const res = await fetch(`${API_BASE}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || "Order failed");

      // clear server + local cart
      try {
        await fetch(`${API_BASE}/cart/clear`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ buyerEmail }),
        });
      } finally {
        setLSCart(buyerEmail, { items: [] });
        setCart({ items: [] });
      }

      // tiny success delay for UX polish
      setTimeout(() => {
        alert("Order placed!");
        nav("/buyer/orders");
      }, 300);
    } catch (err) {
      alert(err.message || "Could not place order");
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="cart-wrap">
      <div className="cart-grid">
        <h2 className="cart-title">My Cart</h2>

        {/* LEFT: list */}
        <section className="cart-list">
          {err && <div className="alert-warn">{err}</div>}
          {loading ? (
            <div className="skeleton" />
          ) : cart.items.length === 0 ? (
            <div className="empty">
              <div className="bag">🛒</div>
              <h3>Your cart is empty</h3>
              <p>Add fresh items from the marketplace.</p>
              <Link to="/buyer" className="btn btn-primary">Browse products</Link>
            </div>
          ) : (
            <div className="list">
              {cart.items.map((i) => {
                const syncing = syncingId === i.productId;
                const line = Number(i.quantity || 0) * Number(i.pricePerUnit || 0);
                return (
                  <article className={`row ${syncing ? "syncing" : ""}`} key={i.productId}>
                    <img src={toImg(i.imageUrl)} alt={i.name} className="thumb" />
                    <div className="meta">
                      <h4 className="name">{i.name}</h4>
                      <div className="sub">₹{i.pricePerUnit} / {i.unit}</div>
                    </div>
                    <div className="qty">
                      <button type="button" onClick={() => updateQty(i.productId, -1)} aria-label="Decrease">
                        −
                      </button>
                      <span className={`q ${bumpId === i.productId ? "bump" : ""}`}>{i.quantity}</span>
                      <button type="button" onClick={() => updateQty(i.productId, +1)} aria-label="Increase">
                        +
                      </button>
                      {syncing && <span className="dot" aria-hidden />}
                    </div>
                    <div className="line-total">₹{line.toLocaleString("en-IN")}</div>
                    <button
                      type="button"
                      className="remove"
                      onClick={() => removeItem(i.productId)}
                      aria-label="Remove item"
                    >
                      ✕
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* RIGHT: summary */}
        <aside className="summary">
          <div className="sum-head">
            <span>Total</span>
            <span className="items">({itemsCount} {itemsCount === 1 ? "item" : "items"})</span>
          </div>
          <div className="sum-total">₹{total.toLocaleString("en-IN")}</div>
          <div className="sum-actions">
            <button type="button" className="btn soft" onClick={clearCart} disabled={placing}>
              Clear Cart
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={placeOrder}
              disabled={placing || cart.items.length === 0}
            >
              {placing ? (
                <span className="btn-load">
                  <span className="spinner" aria-hidden />
                  Placing…
                </span>
              ) : (
                "Place Order"
              )}
            </button>
          </div>
        </aside>
      </div>

      {/* FULL-SCREEN OVERLAY WHILE PLACING ORDER */}
      {placing && (
        <div className="overlay" role="status" aria-live="polite" aria-label="Placing your order">
          <div className="loader">
            <div className="ring" />
            <p>Placing your order…</p>
            <span className="dots"><i /> <i /> <i /></span>
          </div>
        </div>
      )}

      <style>{`
        /* Shell */
        .cart-wrap{
          max-width:1240px;
          margin:48px auto;
          padding:0 24px 80px;
          font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
        }

        /* Grid: 2 columns, heading spans both */
        .cart-grid{
          display:grid;
          grid-template-columns: 1.75fr 1fr;
          gap:32px;
          align-items:start;
        }
        .cart-title{
          grid-column:1 / -1;
          margin:0 0 8px;
          font-size:32px;
          font-weight:900;
          color:#0f172a;
          letter-spacing:-0.02em;
        }

        /* Left column */
        .cart-list{grid-column:1}
        .alert-warn{
          margin: 12px 0 20px;
          padding: 14px 16px;
          border-radius: 12px;
          background:#fef3c7;
          border:1px solid #fbbf24;
          color:#92400e;
          font-weight:600;
          font-size:0.95rem;
        }
        .skeleton{
          height:160px;
          border-radius:20px;
          background:linear-gradient(90deg,#f8fafc 25%,#f1f5f9 50%,#f8fafc 75%);
          background-size:200% 100%;
          animation:sh 1.4s ease-in-out infinite;
        }
        @keyframes sh{to{background-position:200% 0}}

        /* Empty */
        .empty{
          display:grid;
          place-items:center;
          text-align:center;
          gap:12px;
          padding:64px 24px;
          border-radius:20px;
          background:linear-gradient(135deg,#f8fafc 0%,#f1f5f9 100%);
          border:2px dashed #cbd5e1;
        }
        .empty .bag{font-size:56px; opacity:0.9; margin-bottom:4px}
        .empty h3{margin:0; font-size:1.35rem; font-weight:800; color:#1e293b}

        /* Item rows */
        .list{ display:grid; gap:12px; }
        .row{
          display:grid;
          grid-template-columns: 72px 1fr auto auto auto;
          gap:12px;
          align-items:center;
          background:#fff;
          border:1px solid #e5e7eb;
          border-radius:16px;
          padding:10px;
          box-shadow:0 8px 22px rgba(16,24,40,.06);
        }
        .row.syncing{ opacity:.7 }
        .thumb{
          width:72px; height:72px; border-radius:12px; object-fit:cover;
          background:#f3f4f6; border:1px solid #e5e7eb;
        }
        .meta .name{ margin:0 0 4px; font-size:14px; font-weight:800; color:#0f172a }
        .meta .sub{ color:#64748b; font-size:12px; }

        .qty{ display:flex; align-items:center; gap:8px; }
        .qty button{
          width:28px; height:28px; border-radius:8px; border:1px solid #e5e7eb; background:#fff; cursor:pointer;
          font-weight:900; font-size:16px; line-height:1;
        }
        .qty .q{ min-width:24px; text-align:center; font-weight:800; }
        .qty .q.bump{ animation:bump .26s ease-out }
        @keyframes bump{
          0%{ transform:scale(1) } 50%{ transform:scale(1.15) } 100%{ transform:scale(1) }
        }
        .qty .dot{ width:6px; height:6px; border-radius:50%; background:#10b981; display:inline-block; }

        .line-total{ font-weight:800; color:#0f172a; min-width:90px; text-align:right }
        .remove{
          width:28px; height:28px; border-radius:8px; background:#fee2e2; border:1px solid #fecaca; cursor:pointer;
          font-weight:900; line-height:1; color:#b91c1c;
        }

        /* Summary */
        .summary{
          position:sticky; top:24px;
          display:flex; flex-direction:column; gap:12px;
          background:#fff; border:1px solid #e5e7eb; border-radius:16px; padding:16px;
          box-shadow:0 8px 22px rgba(16,24,40,.06);
        }
        .sum-head{ display:flex; justify-content:space-between; color:#475569; font-weight:700 }
        .sum-total{ font-size:28px; font-weight:900; color:#0f172a }
        .sum-actions{ display:flex; gap:10px }
        .btn{
          border:1px solid #e5e7eb; padding:10px 14px; border-radius:12px; background:#fff; cursor:pointer; font-weight:800;
        }
        .btn.soft{ background:#f8fafc }
        .btn-primary{
          background:#2f8d46; color:#fff; border:1px solid #2b7a3e;
          box-shadow: 0 6px 18px rgba(47,141,70,.25);
        }
        .btn:disabled{ opacity:.6; cursor:not-allowed }

        /* Inline spinner inside the button */
        .btn-load{ display:inline-flex; align-items:center; gap:8px }
        .spinner{
          width:16px; height:16px; border-radius:50%;
          border:2px solid rgba(255,255,255,.35);
          border-top-color:#fff;
          animation:spin .9s linear infinite;
        }
        @keyframes spin{ to{ transform: rotate(360deg) } }

        /* Page overlay during placing */
        .overlay{
          position:fixed; inset:0; z-index:9999;
          background:rgba(15, 23, 42, .55);
          display:grid; place-items:center;
          backdrop-filter: blur(2px);
        }
        .loader{
          background:#fff; border:1px solid #e2e8f0; border-radius:18px;
          padding:24px 28px; width:min(92vw, 360px); text-align:center;
          box-shadow:0 18px 60px rgba(0,0,0,.25);
        }
        .loader .ring{
          width:56px; height:56px; margin:0 auto 12px; border-radius:50%;
          border:5px solid #e5f9f2; border-top-color:#10b981;
          animation:spin 1s linear infinite;
        }
        .loader p{
          margin:0; font-weight:800; color:#0f172a; letter-spacing:-.01em
        }
        .dots{ display:inline-flex; gap:6px; margin-top:8px }
        .dots i{
          width:6px; height:6px; border-radius:50%; background:#10b981; opacity:.3;
          animation:bounce 1.2s ease-in-out infinite;
        }
        .dots i:nth-child(2){ animation-delay:.15s }
        .dots i:nth-child(3){ animation-delay:.3s }
        @keyframes bounce{
          0%,80%,100%{ transform: translateY(0); opacity:.3 }
          40%{ transform: translateY(-6px); opacity:1 }
        }

        /* Responsive */
        @media (max-width: 980px){
          .cart-grid{ grid-template-columns: 1fr; }
          .row{ grid-template-columns: 64px 1fr auto auto 28px }
          .summary{ position:static }
        }
      `}</style>
    </div>
  );
}