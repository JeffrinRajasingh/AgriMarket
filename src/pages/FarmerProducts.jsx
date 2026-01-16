// src/pages/FarmerProducts.jsx
import { useEffect, useMemo, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";

const API = process.env.REACT_APP_API_BASE || "http://localhost:5000";

export default function FarmerProducts() {
  const nav = useNavigate();
  const role = (localStorage.getItem("userRole") || "").toLowerCase();
  const email = (localStorage.getItem("userEmail") || "").trim();

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [items, setItems] = useState([]);

  // UI state
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");     // all | active | inactive
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("new");         // new | priceAsc | priceDesc | qtyAsc | qtyDesc
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 9;

  // Guard routes
  useEffect(() => {
    if (!email) { nav("/login", { replace: true }); return; }
    if (role && role !== "farmer") { nav("/buyer", { replace: true }); return; }
  }, [email, role, nav]);

  // Load products (memoized)
  const load = useCallback(async () => {
    try {
      setLoading(true);
      setErr("");
      const res = await fetch(`${API}/products?email=${encodeURIComponent(email)}`);
      const j = await res.json();
      if (!j.success) throw new Error(j.message || "Failed to fetch products");
      setItems(j.products || []);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, [email]);

  useEffect(() => { load(); }, [load]); // on mount & when email changes

  // Derived
  const categories = useMemo(() => {
    const s = new Set();
    items.forEach(p => p.category && s.add(p.category));
    return ["all", ...Array.from(s)];
  }, [items]);

  const filtered = useMemo(() => {
    let list = [...items];
    if (q.trim()) {
      const t = q.trim().toLowerCase();
      list = list.filter(p =>
        p.name?.toLowerCase().includes(t) ||
        p.description?.toLowerCase().includes(t) ||
        p.category?.toLowerCase().includes(t)
      );
    }
    if (status !== "all") list = list.filter(p => status === "active" ? p.isActive : !p.isActive);
    if (category !== "all") list = list.filter(p => p.category === category);

    switch (sort) {
      case "priceAsc": list.sort((a,b)=>Number(a.pricePerUnit)-Number(b.pricePerUnit)); break;
      case "priceDesc": list.sort((a,b)=>Number(b.pricePerUnit)-Number(a.pricePerUnit)); break;
      case "qtyAsc": list.sort((a,b)=>Number(a.quantity)-Number(b.quantity)); break;
      case "qtyDesc": list.sort((a,b)=>Number(b.quantity)-Number(a.quantity)); break;
      default: list.sort((a,b)=>(new Date(b.createdAt||0))-(new Date(a.createdAt||0)));
    }
    return list;
  }, [items, q, status, category, sort]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = useMemo(() => {
    const start = (page-1)*PAGE_SIZE;
    return filtered.slice(start, start+PAGE_SIZE);
  }, [filtered, page]);

  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [totalPages, page]);

  // Inline helpers
  const updateOne = async (id, patch) => {
    const res = await fetch(`${API}/products/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const j = await res.json();
    if (!j.success) throw new Error(j.message || "Update failed");
    setItems(prev => prev.map(it => it._id === id ? j.product : it));
  };

  const onDelete = async (id, name) => {
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    const res = await fetch(`${API}/products/${id}`, { method: "DELETE" });
    const j = await res.json();
    if (!j.success) throw new Error(j.message || "Delete failed");
    setItems(prev => prev.filter(it => it._id !== id));
  };

  return (
    <div className="mp-wrap">
      {/* Top bar */}
      <header className="mp-top">
        <div className="left">
          <Link to="/farmer" className="back">
            ← Back to Dashboard
          </Link>
          <h1>My Listings</h1>
          <span className="muted">Manage your products, pricing, and stock.</span>
        </div>
        <div className="right">
          <Link to="/add-product" className="btn">+ New Listing</Link>
        </div>
      </header>

      {/* Filters */}
      <section className="toolbar cardish">
        <input
          className="inp"
          placeholder="Search name, description, category…"
          value={q}
          onChange={(e)=>{ setQ(e.target.value); setPage(1); }}
        />
        <select className="inp" value={status} onChange={(e)=>{ setStatus(e.target.value); setPage(1); }}>
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <select className="inp" value={category} onChange={(e)=>{ setCategory(e.target.value); setPage(1); }}>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="inp" value={sort} onChange={(e)=>setSort(e.target.value)}>
          <option value="new">Newest</option>
          <option value="priceAsc">Price ↑</option>
          <option value="priceDesc">Price ↓</option>
          <option value="qtyAsc">Quantity ↑</option>
          <option value="qtyDesc">Quantity ↓</option>
        </select>
        <button className="btn-secondary" onClick={load}>Refresh</button>
      </section>

      {/* Quick summary chips */}
      <section className="chips">
        <Chip label="All" value={items.length} />
        <Chip label="Active" value={items.filter(p=>p.isActive).length} />
        <Chip label="Inactive" value={items.filter(p=>!p.isActive).length} />
        <Chip label="Low Stock (≤5)" value={items.filter(p=>Number(p.quantity)<=5).length} tone="warn" />
      </section>

      {/* Content */}
      <main className="content">
        {err && <div className="alert error">{err}</div>}
        {loading ? (
          <SkeletonGrid />
        ) : paged.length ? (
          <div className="grid">
            {paged.map(p => (
              <ProductCard
                key={p._id}
                p={p}
                api={API}
                onUpdate={updateOne}
                onDelete={onDelete}
              />
            ))}
          </div>
        ) : (
          <div className="empty">
            <p>No listings match your filters.</p>
            <Link className="btn" to="/add-product">Add your first product</Link>
          </div>
        )}
      </main>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="pagination">
          <button disabled={page===1} onClick={()=>setPage(p=>p-1)}>Prev</button>
          <span>Page {page} / {totalPages}</span>
          <button disabled={page===totalPages} onClick={()=>setPage(p=>p+1)}>Next</button>
        </div>
      )}

      {/* Styles */}
      <style>{`
  /* ================= Theme tokens (scoped to this page) ================= */
  :root{
    --green: #2f8d46;
    --green-strong: #1f6d37;

    --bg: #f7faf7;
    --card: #ffffff;
    --surface-2: #f3f4f6;

    --text-primary: #0f172a;
    --text-strong: #0f5132;
    --muted: #6b7280;

    --border: #e5e7eb;
    --border-strong: #cbd5e1;

    --ring: 0 0 0 3px color-mix(in oklab, var(--green) 16%, transparent);
    --shadow-card: 0 8px 22px rgba(16,24,40,.06);
    --shadow-chip: 0 4px 10px rgba(0,0,0,.04);

    --warn-bg: #fff7ec;
    --warn-border: #f6d5a3;
    --warn-text: #92400e;

    --danger: #b00020;
    --danger-bg: #fde7ea;
    --danger-border: #f5c2c7;

    --link: #0ea5e9;
    --thumb-bg: #f3f4f6;
    --thumb-ph: #9ca3af;
  }
  :root[data-theme="dark"]{
    --green: #4ccb79;
    --green-strong: #27a65b;

    --bg: #0b1220;
    --card: #0f172a;
    --surface-2: #111827;

    --text-primary: #e7ecf5;
    --text-strong: #c6f6d5;
    --muted: #aab3c2;

    --border: rgba(255,255,255,.14);
    --border-strong: rgba(255,255,255,.22);

    --ring: 0 0 0 3px color-mix(in oklab, var(--green) 28%, transparent);
    --shadow-card: 0 14px 30px rgba(0,0,0,.5);
    --shadow-chip: 0 4px 10px rgba(0,0,0,.3);

    --warn-bg: color-mix(in oklab, #f59e0b 18%, transparent);
    --warn-border: color-mix(in oklab, #f59e0b 40%, transparent);
    --warn-text: #ffd8a0;

    --danger: #ffb5c0;
    --danger-bg: color-mix(in oklab, #b00020 26%, transparent);
    --danger-border: color-mix(in oklab, #ff6b81 40%, transparent);

    --link: #7dd3fc;
    --thumb-bg: #0c1324;
    --thumb-ph: #9aa2b1;
  }

  /* ================= Base layout ================= */
  .mp-wrap{ padding:16px; background:var(--bg); min-height:70vh; transition: background-color .2s ease; }

  .mp-top{ display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; }
  .mp-top .left{ display:flex; flex-direction:column; gap:4px; }
  .back{ text-decoration:none; color:var(--link); font-weight:700; }
  .back:hover{ text-decoration:underline; }
  .mp-top h1{ margin:0; font-size:20px; font-weight:800; color: var(--text-primary); }
  .muted{ color:var(--muted); font-size:12px; }

  .btn{
    background:var(--green); color:#fff; border:1px solid transparent;
    padding:8px 12px; border-radius:10px; cursor:pointer; text-decoration:none; font-weight:700;
    transition: transform .15s ease, filter .15s ease, box-shadow .2s ease;
  }
  .btn:hover{ transform: translateY(-1px); filter: brightness(1.03); }
  .btn-secondary{
    background:var(--surface-2); border:1px solid var(--border);
    padding:8px 12px; border-radius:10px; cursor:pointer; color: var(--text-primary);
  }

  .cardish{
    background:var(--card); border:1px solid var(--border); border-radius:14px; padding:10px;
    display:flex; gap:8px; flex-wrap:wrap; box-shadow: var(--shadow-card);
    transition: background-color .2s ease, border-color .2s ease, box-shadow .2s ease, color .2s ease;
  }
  .toolbar .inp{
    padding:8px 10px; border:1px solid var(--border); border-radius:10px; min-width:160px;
    background: var(--card); color: var(--text-primary);
    transition: border-color .2s ease, box-shadow .2s ease, background-color .2s ease, color .2s ease;
  }
  .toolbar .inp:focus{ border-color: color-mix(in oklab, var(--green) 35%, var(--border)); box-shadow: var(--ring); outline:none; }

  /* ================= Filters / chips ================= */
  .chips{ display:flex; gap:10px; margin:10px 0 6px; flex-wrap:wrap; }
  .chip{
    background:var(--card); border:1px solid var(--border); border-radius:999px; padding:6px 10px; font-weight:700;
    box-shadow: var(--shadow-chip); color: var(--text-primary);
    transition: background-color .2s ease, border-color .2s ease, color .2s ease;
  }
  .chip .lbl{ color: color-mix(in oklab, var(--text-primary) 80%, #374151); margin-right:6px; }
  .chip.warn{ border-color: var(--warn-border); background: var(--warn-bg); color: var(--warn-text); }

  /* ================= Grid ================= */
  .content{ margin-top:8px; }
  .grid{ display:grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap:14px; }
  @media (max-width: 1024px){ .grid{ grid-template-columns: repeat(2, minmax(0,1fr)); } }
  @media (max-width: 620px){ .grid{ grid-template-columns: 1fr; } }

  /* ================= Product card ================= */
  .card{
    background:var(--card); border:1px solid var(--border); border-radius:16px; padding:12px; box-shadow: var(--shadow-card);
    transition: background-color .2s ease, border-color .2s ease, box-shadow .2s ease, color .2s ease;
  }
  .p-top{ display:flex; gap:12px; }
  .thumb{
    width:92px; height:92px; border-radius:12px; object-fit:cover; border:1px solid var(--border); background: var(--thumb-bg);
  }
  .thumb.ph{ display:grid; place-items:center; font-size:22px; color: var(--thumb-ph); }

  .p-meta{ display:flex; flex-direction:column; gap:2px; min-width:0; }
  .name{ font-weight:800; font-size:16px; margin:0; color: var(--text-strong); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .desc{ color:var(--muted); font-size:12px; height:32px; overflow:hidden; }

  .badges{ display:flex; gap:8px; flex-wrap:wrap; margin-top:4px; }
  .badge{
    border:1px solid var(--border); border-radius:999px; padding:2px 8px; font-size:12px; background:var(--card);
    color: var(--text-primary);
  }
  .badge.green{
    background: color-mix(in oklab, #86efac 22%, transparent);
    border-color: color-mix(in oklab, #86efac 55%, var(--border));
    color:#065f46;
  }
  :root[data-theme="dark"] .badge.green{ color: color-mix(in oklab, #eafff4 90%, #065f46); }
  .badge.gray{ background: var(--surface-2); color: color-mix(in oklab, var(--text-primary) 80%, #374151); }
  .badge.warn{ background: var(--warn-bg); border-color: var(--warn-border); color: var(--warn-text); }

  .p-line{ display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-top:10px; }
  .label{ color:var(--muted); font-size:12px; margin-bottom:4px; }
  .inline { display:flex; align-items:center; gap:6px; }
  .inline input{
    width:100%; border:1px solid var(--border); border-radius:8px; padding:6px 8px; background: var(--card); color: var(--text-primary);
    transition: border-color .2s ease, box-shadow .2s ease, background-color .2s ease, color .2s ease;
  }
  .inline input:focus{ border-color: color-mix(in oklab, var(--green) 35%, var(--border)); box-shadow: var(--ring); outline:none; }
  .unit{ color:var(--muted); font-weight:700; }

  /* ================= Row actions ================= */
  .actions{ display:flex; align-items:center; justify-content:space-between; margin-top:10px; gap:8px; }

  .switch { position:relative; display:inline-block; width:46px; height:26px; }
  .switch input { display:none; }
  .slider { position:absolute; inset:0; border-radius:999px; background: var(--border-strong); transition: .2s; }
  .slider::before{
    content:""; position:absolute; width:20px; height:20px; left:3px; top:3px; background: var(--card);
    border-radius:50%; box-shadow:0 1px 4px rgba(0,0,0,.2); transition:.2s;
  }
  .switch input:checked + .slider{ background: color-mix(in oklab, #86efac 55%, var(--border)); }
  .switch input:checked + .slider::before{ transform: translateX(20px); }

  .rowbtns{ display:flex; gap:10px; }
  .link{ color:var(--link); background:none; border:none; padding:0; cursor:pointer; text-decoration:none; }
  .link:hover{ text-decoration:underline; }
  .link-warn{ color: #b91c1c; background:none; border:none; padding:0; cursor:pointer; }
  :root[data-theme="dark"] .link-warn{ color: #ff8a90; }

  /* ================= System messages ================= */
  .alert.error{
    color: var(--danger); background: var(--danger-bg); border:1px solid var(--danger-border);
    padding:10px 12px; border-radius:8px; margin-bottom:12px;
  }
  .empty{ text-align:center; padding:18px; color: var(--muted); }

  /* ================= Pagination ================= */
  .pagination{ display:flex; gap:10px; justify-content:center; padding:14px; }
  .pagination button{
    padding:6px 10px; border:1px solid var(--border); background: var(--card); border-radius:8px; cursor:pointer; color: var(--text-primary);
    transition: border-color .2s ease, background-color .2s ease, color .2s ease, transform .15s ease;
  }
  .pagination button:hover{
    transform: translateY(-1px);
    border-color: color-mix(in oklab, var(--green) 35%, var(--border));
  }
`}</style>

    </div>
  );
}

/* ---------- Small components ---------- */
function Chip({ label, value, tone }) {
  return (
    <div className={`chip ${tone==='warn' ? 'warn' : ''}`}>
      <span className="lbl">{label}</span>
      <span>{value}</span>
    </div>
  );
}

function ProductCard({ p, api, onUpdate, onDelete }) {
  const [price, setPrice] = useState(p.pricePerUnit ?? 0);
  const [qty, setQty] = useState(p.quantity ?? 0);
  useEffect(()=>{ setPrice(p.pricePerUnit ?? 0); }, [p.pricePerUnit]);
  useEffect(()=>{ setQty(p.quantity ?? 0); }, [p.quantity]);

  const low = Number(qty) <= 5;

  const savePrice = async () => {
    try {
      await onUpdate(p._id, { pricePerUnit: Number(price) });
    } catch (e) { alert(e.message); }
  };
  const saveQty = async () => {
    try {
      await onUpdate(p._id, { quantity: Math.max(0, Number(qty)) });
    } catch (e) { alert(e.message); }
  };
  const toggleActive = async (checked) => {
    try {
      await onUpdate(p._id, { isActive: checked });
    } catch (e) { alert(e.message); }
  };

  return (
    <article className="card">
      <div className="p-top">
        {p.imageUrl ? (
          <img className="thumb" src={api + p.imageUrl} alt={p.name} />
        ) : (
          <div className="thumb ph">📦</div>
        )}
        <div className="p-meta">
          <h3 className="name" title={p.name}>{p.name}</h3>
          <div className="desc" title={p.description}>{p.description}</div>
          <div className="badges">
            <span className={`badge ${p.isActive ? 'green' : 'gray'}`}>{p.isActive ? "Active" : "Inactive"}</span>
            <span className="badge">{p.category || "Uncategorized"}</span>
            <span className={`badge ${low ? 'warn' : ''}`}>{low ? "Low stock" : "In stock"}</span>
          </div>
        </div>
      </div>

      <div className="p-line">
        <div>
          <div className="label">Price</div>
          <div className="inline">
            <input
              type="number"
              value={price}
              onChange={(e)=>setPrice(e.target.value)}
              onBlur={savePrice}
              onKeyDown={(e)=>{ if(e.key==='Enter') e.currentTarget.blur(); }}
            />
            <span className="unit">₹ / {p.unit || "unit"}</span>
          </div>
        </div>
        <div>
          <div className="label">Quantity</div>
          <div className="inline">
            <input
              type="number"
              value={qty}
              onChange={(e)=>setQty(e.target.value)}
              onBlur={saveQty}
              onKeyDown={(e)=>{ if(e.key==='Enter') e.currentTarget.blur(); }}
            />
            <span className="unit">{p.unit || "unit"}</span>
          </div>
        </div>
      </div>

      <div className="actions">
        <label className="switch" title="Activate / Deactivate">
          <input
            type="checkbox"
            checked={!!p.isActive}
            onChange={(e)=>toggleActive(e.target.checked)}
          />
          <span className="slider"/>
        </label>

        <div className="rowbtns">
          <Link className="link" to={`/edit-product?id=${p._id}`}>Edit</Link>
          <button className="link-warn" onClick={()=>onDelete(p._id, p.name)}>Delete</button>
        </div>
      </div>
    </article>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid">
      {Array.from({ length: 6 }).map((_, i) => (
        <div className="card" key={i} style={{opacity:.7}}>
          <div className="p-top">
            <div className="thumb ph" />
            <div className="p-meta" style={{width:"100%"}}>
              <div style={{height:14,background:"#eef2f7",borderRadius:6,margin:"6px 0",width:"60%"}}></div>
              <div style={{height:12,background:"#eef2f7",borderRadius:6,margin:"6px 0",width:"90%"}}></div>
              <div style={{display:"flex",gap:8,marginTop:6}}>
                <div style={{height:20,width:70,background:"#eef2f7",borderRadius:999}}></div>
                <div style={{height:20,width:90,background:"#eef2f7",borderRadius:999}}></div>
                <div style={{height:20,width:80,background:"#eef2f7",borderRadius:999}}></div>
              </div>
            </div>
          </div>
          <div className="p-line" style={{marginTop:12}}>
            <div><div style={{height:34,background:"#eef2f7",borderRadius:8}}/></div>
            <div><div style={{height:34,background:"#eef2f7",borderRadius:8}}/></div>
          </div>
          <div className="actions" style={{marginTop:12}}>
            <div style={{height:26,width:46,background:"#eef2f7",borderRadius:999}}/>
            <div style={{display:"flex",gap:10}}>
              <div style={{height:14,width:40,background:"#eef2f7",borderRadius:4}}/>
              <div style={{height:14,width:50,background:"#eef2f7",borderRadius:4}}/>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
