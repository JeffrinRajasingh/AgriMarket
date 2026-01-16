import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API_BASE = (process.env.REACT_APP_API_BASE || "http://localhost:5000").replace(/\/$/, "");
const toImg = (u) => (u ? (u.startsWith("http") ? u : `${API_BASE}${u}`) : "/default.jpg");

export default function Marketplace() {
  const nav = useNavigate();

  // ---- Filters & UI State ----
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [location, setLocation] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [onlyInStock, setOnlyInStock] = useState(true);

  // ---- Data ----
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [products, setProducts] = useState([]);
  const [justAddedId, setJustAddedId] = useState(null);

  // ---- Pagination ----
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const buyerEmail =
    (localStorage.getItem("userEmail") ||
      localStorage.getItem("email") ||
      "buyer@example.com").trim();

  // Fetch all active products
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

  // Build category list
  const categories = useMemo(() => {
    const set = new Set(products.map((p) => (p.category || "").trim()).filter(Boolean));
    return ["", ...Array.from(set).sort()];
  }, [products]);

  // Search debounce
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim().toLowerCase()), 250);
    return () => clearTimeout(t);
  }, [search]);

  // Apply filters
  const filtered = useMemo(() => {
    let list = [...products];
    if (debouncedSearch)
      list = list.filter((p) =>
        `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(debouncedSearch)
      );
    if (category) list = list.filter((p) => (p.category || "") === category);
    const min = minPrice === "" ? -Infinity : Number(minPrice);
    const max = maxPrice === "" ? Infinity : Number(maxPrice);
    list = list.filter((p) => {
      const price = Number(p.pricePerUnit ?? p.price ?? 0);
      return price >= min && price <= max;
    });
    if (location.trim()) {
      const loc = location.trim().toLowerCase();
      list = list.filter((p) =>
        `${p.city || ""} ${p.state || ""} ${p.location || ""}`.toLowerCase().includes(loc)
      );
    }
    if (onlyInStock) list = list.filter((p) => Number(p.quantity ?? 0) > 0);
    list.sort((a, b) => {
      const pa = Number(a.pricePerUnit ?? a.price ?? 0);
      const pb = Number(b.pricePerUnit ?? b.price ?? 0);
      const na = String(a.name || "").toLowerCase();
      const nb = String(b.name || "").toLowerCase();
      if (sortBy === "priceAsc") return pa - pb;
      if (sortBy === "priceDesc") return pb - pa;
      if (sortBy === "nameAsc") return na.localeCompare(nb);
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0); // newest
    });
    return list;
  }, [products, debouncedSearch, category, minPrice, maxPrice, location, onlyInStock, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageClamped = Math.min(page, totalPages);
  const visible = filtered.slice((pageClamped - 1) * pageSize, pageClamped * pageSize);

  useEffect(() => { setPage(1); }, [debouncedSearch, category, minPrice, maxPrice, location, onlyInStock, sortBy]);

  // ✅ Add to Cart with Login Redirect
  const addToCart = async (p) => {
    const email = (localStorage.getItem("userEmail") || "").trim();
    const role = (localStorage.getItem("userRole") || "").toLowerCase();

    if (!email || role !== "buyer") {
      nav("/login", {
        replace: true,
        state: { from: "/marketplace", intent: { addProductId: p._id } },
      });
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/cart/add`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ buyerEmail: email, productId: p._id, quantity: 1 }),
      });
      const json = await res.json();
      if (!json?.success) throw new Error(json?.message || "Cart add failed");
    } catch (e) {
      console.warn("Cart add failed:", e.message);
    } finally {
      setJustAddedId(p._id);
      setTimeout(() => setJustAddedId(null), 900);
    }
  };

  const logout = () => {
    localStorage.removeItem("userEmail");
    localStorage.removeItem("userRole");
    nav("/login", { replace: true });
  };

  return (
    <div className="container dashboard">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sb-header">
          <div className="sb-icon">🧺</div>
          <div>
            <h3>Marketplace</h3>
            <p>{buyerEmail}</p>
          </div>
        </div>
        <nav className="sb-nav">
          <Link to="/buyer">🏠 Dashboard</Link>
          <Link to="/marketplace" aria-current="page">🧺 Marketplace</Link>
          <Link to="/buyer/cart">🛒 Cart</Link>
          <Link to="/buyer/orders">📑 My Orders</Link>
          <Link to="/buyer/messages">💬 Messages</Link>
          <Link to="/buyer/profile">👤 Profile</Link>
        </nav>
      </aside>

      {/* Main */}
      <main className="main-content">
        <div className="header-row">
          <h2>Find the right product</h2>
          <button className="btn" onClick={logout}>Logout</button>
        </div>

        {/* Filters */}
        <section className="card block">
          <div className="filters">
            <div className="filter search">
              <label>Search</label>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, description, category…"
              />
            </div>
            <div className="filter">
              <label>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {categories.map((c, i) => (
                  <option key={i} value={c}>{c || "All"}</option>
                ))}
              </select>
            </div>
            <div className="filter price">
              <label>Price (₹)</label>
              <div className="price-row">
                <input
                  type="number"
                  placeholder="Min"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                />
                <span>–</span>
                <input
                  type="number"
                  placeholder="Max"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                />
              </div>
            </div>
            <div className="filter">
              <label>Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City / State"
              />
            </div>
            <div className="filter">
              <label>Sort by</label>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="newest">Newest</option>
                <option value="priceAsc">Price: Low to High</option>
                <option value="priceDesc">Price: High to Low</option>
                <option value="nameAsc">Name A–Z</option>
              </select>
            </div>
            <div className="filter toggle">
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                />
                <span>In stock only</span>
              </label>
            </div>
          </div>
        </section>

        <div className="results-meta">
          <span className="muted">
            {loading ? "Loading…" : `${filtered.length} result${filtered.length === 1 ? "" : "s"}`}
          </span>
        </div>

        {error && <div role="alert" className="alert error">{error}</div>}

        {/* Product Grid */}
        <section className="products">
          {loading ? (
            <SkeletonGrid />
          ) : filtered.length === 0 ? (
            <Empty />
          ) : (
            visible.map((p) => {
              const img = toImg(p.imageUrl);
              return (
                <article key={p._id} className="product-card">
                  <div className="product-image" style={{ backgroundImage: `url(${img})` }} />
                  <div className="product-info">
                    <h3 className="name">{p.name}</h3>
                    <div className="row">
                      <div className="price">
                        ₹{p.pricePerUnit} / {p.unit}
                      </div>
                      <span className={`badge ${p.quantity > 0 ? "ok" : "out"}`}>
                        {p.quantity > 0 ? "In stock" : "Out of stock"}
                      </span>
                    </div>
                    <p className="desc">{p.description || "—"}</p>
                    <div className="meta muted">
                      {(p.city || p.state)
                        ? `${p.city || ""}${p.city && p.state ? ", " : ""}${p.state || ""}`
                        : ""}
                      {p.category ? ` • ${p.category}` : ""}
                    </div>
                    <div className="actions">
                      <button
                        className={`btn ${justAddedId === p._id ? "added" : ""}`}
                        disabled={p.quantity <= 0}
                        onClick={() => addToCart(p)}
                      >
                        {justAddedId === p._id ? "Added!" : "Add to Cart"}
                      </button>
                      <Link to={`/products/${p._id}`} className="btn ghost">View</Link>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>

        {/* Pagination */}
        {filtered.length > pageSize && (
          <div className="pager">
            <button className="btn" disabled={pageClamped === 1} onClick={() => setPage((x) => Math.max(1, x - 1))}>
              ← Prev
            </button>
            <span className="muted">Page {pageClamped} / {totalPages}</span>
            <button className="btn" disabled={pageClamped === totalPages} onClick={() => setPage((x) => Math.min(totalPages, x + 1))}>
              Next →
            </button>
          </div>
        )}
      </main>

      {styles()}
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="products">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="product-card skeleton">
          <div className="sk-img" />
          <div className="sk-line lg" />
          <div className="sk-line md" />
          <div className="sk-line sm" />
        </div>
      ))}
    </div>
  );
}
function Empty() {
  return (
    <div className="empty">
      <div className="empty-emoji">🔎</div>
      <h3>No results</h3>
      <p className="muted">Try adjusting filters or search terms.</p>
    </div>
  );
}

/* === Styles === */
function styles() {
  return (
    <style>{`
  :root {
    --primary:#2f8d46; --primary-strong:#267b3d;
    --surface-page:#f9fbf9; --surface-1:#fff; --surface-2:#f6faf7;
    --border-soft:#e4e7e6; --border-subtle:#d1e7d4;
    --text-primary:#0f172a; --text-muted:#6b7280;
    --shadow-sm:0 6px 18px rgba(0,0,0,0.05);
  }
  :root[data-theme="dark"] {
    --primary:#4ccb79; --primary-strong:#27a65b;
    --surface-page:#0b1220; --surface-1:#0f172a; --surface-2:#111c2f;
    --border-soft:rgba(255,255,255,0.14);
    --border-subtle:rgba(255,255,255,0.12);
    --text-primary:#e6eaf5; --text-muted:#aab3c2;
    --shadow-sm:0 10px 22px rgba(0,0,0,0.45);
  }

  .dashboard{display:grid;grid-template-columns:260px 1fr;gap:18px;padding:18px;background:var(--surface-page);min-height:100vh;}
  .sidebar{background:var(--surface-1);border-radius:16px;box-shadow:var(--shadow-sm);border:1px solid var(--border-soft);padding:16px;}
  .sb-header{display:flex;align-items:center;gap:12px;background:linear-gradient(135deg,var(--primary) 25%,var(--primary-strong) 90%);border-radius:12px;padding:10px 12px;margin-bottom:16px;color:#fff;}
  .sb-icon{font-size:24px;} .sb-header h3{margin:0;} .sb-header p{margin:0;font-size:13px;opacity:.9;}
  .sb-nav{display:flex;flex-direction:column;gap:10px;} .sb-nav a{padding:10px 12px;background:var(--surface-2);border-radius:10px;border:1px solid var(--border-subtle);color:var(--primary);font-weight:600;text-decoration:none;}
  .sb-nav a[aria-current="page"]{background:color-mix(in oklab,var(--primary) 15%,transparent);color:#fff;}
  .main-content{background:var(--surface-1);border-radius:16px;padding:18px;box-shadow:var(--shadow-sm);}
  .header-row{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;}
  .btn{background:var(--primary);color:#fff;border:none;padding:8px 12px;border-radius:8px;cursor:pointer;font-weight:600;}
  .btn.ghost{background:transparent;color:var(--primary);border:1px solid color-mix(in oklab,var(--primary) 60%,var(--border-subtle));}
  .btn.added{background:var(--primary-strong);}

  /* Filters layout fix */
  .filters{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));}
  .filter{display:flex;flex-direction:column;gap:6px;}
  .filter label{font-weight:700;color:var(--text-muted);}
  .filter input,.filter select{background:var(--surface-2);color:var(--text-primary);border:1px solid var(--border-soft);border-radius:10px;padding:8px 10px;outline:none;}
  .filter.price{min-width:0;}
  .price-row{display:flex;align-items:center;gap:8px;}
  .price-row input{flex:1 1 0;min-width:0;box-sizing:border-box;}
  .price-row span{flex:0 0 auto;opacity:.7;}
  .checkbox{display:flex;align-items:center;gap:8px;cursor:pointer;}

  .results-meta{margin:10px 0 6px;}
  .muted{color:var(--text-muted);}

  /* Grid */
  .products{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));}
  .product-card{background:var(--surface-1);border:1px solid var(--border-soft);border-radius:14px;overflow:hidden;box-shadow:var(--shadow-sm);display:flex;flex-direction:column;}
  .product-image{height:150px;background-size:cover;background-position:center;}
  .product-info{padding:10px;display:flex;flex-direction:column;gap:6px;}
  .row{display:flex;justify-content:space-between;align-items:center;}
  .price{color:var(--primary);font-weight:700;}
  .badge{font-size:12px;padding:3px 8px;border-radius:999px;border:1px solid var(--border-subtle);}
  .badge.ok{background:color-mix(in oklab,var(--primary) 12%,transparent);color:var(--primary);}
  .badge.out{background:#ffe7e7;border-color:#ffd1d1;color:#c35151;}
  .desc{min-height:34px;color:var(--text-primary);opacity:.9;}
  .meta{font-size:13px;}
  .actions{display:flex;gap:8px;}

  /* Skeletons */
  .skeleton{position:relative;overflow:hidden;padding:10px;}
  .sk-img{height:150px;border-radius:10px;background:#e9eef0;margin-bottom:10px;}
  .sk-line{height:10px;background:#e9eef0;border-radius:6px;margin:6px 0;}
  .sk-line.lg{width:70%;height:14px;} .sk-line.md{width:50%;} .sk-line.sm{width:30%;}
  .skeleton::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,rgba(255,255,255,.45),transparent);animation:shimmer 1.4s infinite;}
  @keyframes shimmer{100%{transform:translateX(100%);}}

  .empty{text-align:center;padding:30px;border:1px dashed var(--border-subtle);border-radius:14px;background:var(--surface-1);margin-top:10px;}
  .empty-emoji{font-size:40px;margin-bottom:8px;}

  .pager{display:flex;align-items:center;gap:12px;justify-content:center;margin:16px 0 6px;}

  @media (max-width:900px){
    .dashboard{grid-template-columns:1fr;}
    .sidebar{display:none;}
  }
`}</style>
  );
}