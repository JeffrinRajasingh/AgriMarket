// src/pages/marketplace.js
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

const API_BASE = (process.env.REACT_APP_API_BASE || "http://localhost:5000").replace(/\/$/, "");
const toImg = (u) => (u ? (u.startsWith("http") ? u : `${API_BASE}${u}`) : "/default.jpg");

export default function PublicMarketplace() {
  const nav = useNavigate();

  // data
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        const res = await fetch(`${API_BASE}/products?onlyActive=true`);
        const json = await res.json();
        if (!json?.success) throw new Error(json?.message || "Failed to load products");
        if (alive) setProducts(Array.isArray(json.products) ? json.products : []);
      } catch (e) {
        if (alive) setError(e.message || "Failed to load products");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => (p.category || "").trim()).filter(Boolean));
    return ["", ...Array.from(set).sort()];
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = [...products];
    if (q) list = list.filter((p) => `${p.name} ${p.category} ${p.description}`.toLowerCase().includes(q));
    if (category) list = list.filter((p) => (p.category || "") === category);
    return list;
  }, [products, search, category]);

  // Public behavior: any click goes to login
  const goLogin = (productId) =>
    nav("/login", { state: { from: "/marketplace", intent: { viewProductId: productId } } });

  return (
    <div className="public-wrap">
      <header className="hero">
        <div>
          <h1>Marketplace</h1>
          <p className="muted">Browse all products. Sign in to buy or add to cart.</p>
        </div>
        <div className="filters">
          <input
            className="input"
            placeholder="Search products…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c, i) => (
              <option key={i} value={c}>
                {c || "All categories"}
              </option>
            ))}
          </select>
        </div>
      </header>

      {error && <div className="alert error">{error}</div>}

      <section className="grid">
        {loading ? (
          Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="card skeleton">
              <div className="sk-img" />
              <div className="sk-line lg" />
              <div className="sk-line md" />
            </div>
          ))
        ) : filtered.length === 0 ? (
          <div className="empty">
            <div className="empty-emoji">🔎</div>
            <h3>No results</h3>
            <p className="muted">Try another search or category.</p>
          </div>
        ) : (
          filtered.map((p) => (
            <article
              key={p._id}
              className="card product"
              role="button"
              tabIndex={0}
              onClick={() => goLogin(p._id)}
              onKeyDown={(e) => (e.key === "Enter" ? goLogin(p._id) : null)}
            >
              <div className="img" style={{ backgroundImage: `url(${toImg(p.imageUrl)})` }} />
              <div className="info">
                <div className="name">{p.name}</div>
                <div className="sub muted">{p.category || "—"}</div>
                <div className="price">
                  ₹{p.pricePerUnit} <span className="unit">/ {p.unit}</span>
                </div>
                <button
                  className="btn"
                  onClick={(e) => {
                    e.stopPropagation(); // keep button click from bubbling
                    goLogin(p._id);
                  }}
                >
                  Add to Cart (Login)
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      {styles()}
    </div>
  );
}

/* minimal inline CSS */
function styles() {
  return (
    <style>{`
  :root{
    --green:#2f8d46; --border:#e5e7eb; --muted:#6b7280;
  }
  .public-wrap{padding:18px;max-width:1200px;margin:0 auto;}
  .hero{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-bottom:16px;}
  .muted{color:var(--muted);}
  .filters{display:flex;gap:10px;}
  .input{border:1px solid var(--border);border-radius:10px;padding:8px 10px;min-width:220px;background:#f9fbfa;}
  .grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));}
  .card{background:#fff;border:1px solid var(--border);border-radius:14px;overflow:hidden;cursor:pointer;}
  .product .img{height:150px;background-size:cover;background-position:center;}
  .product .info{padding:10px;display:flex;flex-direction:column;gap:6px;}
  .name{font-weight:700;}
  .sub{font-size:13px;}
  .price{color:var(--green);font-weight:800;}
  .unit{font-weight:600;opacity:.85;}
  .btn{align-self:flex-start;background:var(--green);color:#fff;border:none;padding:8px 12px;border-radius:8px;cursor:pointer;font-weight:700;}
  .empty{text-align:center;padding:28px;border:1px dashed var(--border);border-radius:14px;background:#fff;}
  .empty-emoji{font-size:40px;margin-bottom:8px;}

  /* skeletons */
  .skeleton{padding:12px;}
  .sk-img{height:150px;border-radius:10px;background:#e9eef0;margin-bottom:10px;}
  .sk-line{height:10px;background:#e9eef0;border-radius:6px;margin:6px 0;}
  .sk-line.lg{width:70%;height:14px;}
  .sk-line.md{width:50%;}

  @media (max-width:760px){
    .hero{flex-direction:column;align-items:flex-start;}
  }
  `}</style>
  );
}
