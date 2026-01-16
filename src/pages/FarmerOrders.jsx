// src/pages/FarmerOrders.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const API = process.env.REACT_APP_API_BASE || "http://localhost:5000";

/* simple JSON fetch helper (frontend-only) */
async function jsonFetch(url, options = {}) {
  const res = await fetch(url, options);
  const ct = res.headers.get("content-type") || "";
  const body = ct.includes("application/json") ? await res.json() : await res.text();
  if (!ct.includes("application/json")) throw new Error(`Unexpected response (${res.status})`);
  if (!res.ok || body?.success === false) throw new Error(body?.message || `HTTP ${res.status}`);
  return body;
}

export default function FarmerOrders() {
  const nav = useNavigate();
  const role = (localStorage.getItem("userRole") || "").toLowerCase();
  const farmerEmail = (localStorage.getItem("userEmail") || "").trim().toLowerCase();

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [orders, setOrders] = useState([]);
  const [q, setQ] = useState("");
  const [activeProfile, setActiveProfile] = useState(null);

  // guard
  useEffect(() => {
    if (!farmerEmail) { nav("/login", { replace: true }); return; }
    if (role && role !== "farmer") { nav("/buyer", { replace: true }); return; }
  }, [farmerEmail, role, nav]);

  // load once
  const load = useCallback(async () => {
    try {
      setLoading(true);
      setErr("");
      const data = await jsonFetch(
        `${API}/farmer/orders/enriched?email=${encodeURIComponent(farmerEmail)}`
      );
      setOrders(data.orders || []);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, [farmerEmail]);

  useEffect(() => { load(); }, [load]);

  // filter/search
  const list = useMemo(() => {
    if (!q.trim()) return orders;
    const t = q.trim().toLowerCase();
    return orders.filter(o => {
      const name = o.buyerProfile?.fullName || "";
      const buyerHit = o.buyerEmail?.toLowerCase().includes(t) || name.toLowerCase().includes(t);
      const itemsHit = (o.items || []).some(it => (it.name || "").toLowerCase().includes(t));
      return buyerHit || itemsHit;
    });
  }, [orders, q]);

  const totalEarnings = useMemo(
    () => list.reduce((sum, o) => sum + Number(o.totalForFarmer || 0), 0),
    [list]
  );

  return (
    <div className="fo-wrap">
      <header className="fo-top">
        <div className="left">
          <Link to="/farmer" className="back">← Back to Dashboard</Link>
          <h1>Orders</h1>
          <span className="muted">Your products sold and their buyers.</span>
        </div>
        <div className="right">
          <button className="btn-secondary" onClick={load}>Refresh</button>
        </div>
      </header>

      <section className="cardish toolbar">
        <div className="chips">
          <Chip label="Orders" value={list.length} />
          <Chip label="Earnings (₹)" value={Number(totalEarnings || 0).toFixed(2)} />
          <Chip label="Unique Buyers" value={new Set(list.map(o => o.buyerEmail)).size} />
        </div>
        <div className="grow" />
        <input
          className="inp"
          placeholder="Search buyer or product…"
          value={q}
          onChange={e => setQ(e.target.value)}
        />
      </section>

      {err && <div className="alert error">{err}</div>}

      <main className="content">
        {loading ? (
          <Skeleton />
        ) : !list.length ? (
          <div className="empty"><p>No orders yet.</p></div>
        ) : (
          <div className="orders">
            {list.map(o => (
              <article className="order-card" key={o._id}>
                <div className="order-head">
                  <div className="id">{shortId(o._id)}</div>
                  <div className="date">{formatDate(o.createdAt)}</div>
                  <div className="spacer" />
                  <div className="total">₹ {Number(o.totalForFarmer || 0).toFixed(2)}</div>
                </div>

                <div className="buyer">
                  <Avatar url={o.buyerProfile?.avatarUrl} name={o.buyerProfile?.fullName || o.buyerEmail} />
                  <div className="buyer-meta">
                    <div className="buyer-name">{o.buyerProfile?.fullName || "—"}</div>
                    <div className="buyer-email">{o.buyerEmail}</div>
                  </div>
                  <div className="spacer" />
                  <button
                    className="btn-outline"
                    onClick={() => setActiveProfile(o.buyerProfile || { email: o.buyerEmail })}
                  >
                    View Profile
                  </button>
                </div>

                <ul className="items">
                  {o.items.map((it, idx) => (
                    <li className="item" key={idx}>
                      {it.imageUrl ? (
                        <img className="thumb" src={API + it.imageUrl} alt={it.name} />
                      ) : (
                        <div className="thumb ph">🧺</div>
                      )}
                      <div className="meta">
                        <div className="name">{it.name}</div>
                        <div className="sub">
                          {it.quantity} × {it.unit} @ ₹{Number(it.pricePerUnit).toFixed(2)}
                        </div>

                        {/* --- Review (if the buyer left one for this item) --- */}
                        {it.myReview && (
                          <div className="review-row" role="note" aria-label="Buyer review">
                            <Stars value={Number(it.myReview.rating || 0)} />
                            {typeof it.myReview.rating === "number" && (
                              <span className="muted" style={{ marginLeft: 6 }}>
                                {Number(it.myReview.rating)}/5
                              </span>
                            )}
                            {it.myReview.comment && (
                              <div className="review-comment">“{it.myReview.comment}”</div>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="spacer" />
                      <div className="subtot">
                        ₹ {(Number(it.pricePerUnit) * Number(it.quantity)).toFixed(2)}
                      </div>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        )}
      </main>

      {activeProfile && (
        <ProfileModal profile={activeProfile} onClose={() => setActiveProfile(null)} />
      )}

      <style>{`
  /* ================= Theme tokens (scoped) ================= */
  :root{
    --green:#2f8d46;

    --bg:#f7faf7;
    --card:#ffffff;
    --surface-2:#f3f4f6;

    --text-primary:#0f172a;
    --muted:#6b7280;

    --border:#e5e7eb;
    --border-strong:#cbd5e1;

    --link:#0ea5e9;

    --thumb-ph:#9ca3af;

    --shadow-card:0 8px 22px rgba(16,24,40,.06);
    --shadow-elev:0 10px 30px rgba(0,0,0,.15);
  }
  :root[data-theme="dark"]{
    --green:#4ccb79;

    --bg:#0b1220;
    --card:#0f172a;
    --surface-2:#111827;

    --text-primary:#e7ecf5;
    --muted:#aab3c2;

    --border:rgba(255,255,255,.14);
    --border-strong:rgba(255,255,255,.22);

    --link:#7dd3fc;

    --thumb-ph:#9aa2b1;

    --shadow-card:0 14px 30px rgba(0,0,0,.5);
    --shadow-elev:0 18px 40px rgba(0,0,0,.6);
  }

  /* ================= Base ================= */
  .fo-wrap{ padding:16px; background:var(--bg); min-height:70vh; transition: background-color .2s ease; }

  .fo-top{ display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; }
  .back{ text-decoration:none; color:var(--link); font-weight:700; }
  .back:hover{ text-decoration:underline; }
  .muted{ color:var(--muted); font-size:12px; }

  .btn-secondary,.btn-outline{
    background:var(--card); border:1px solid var(--border); padding:8px 12px; border-radius:10px; cursor:pointer; color:var(--text-primary);
    transition: background-color .2s ease, border-color .2s ease, color .2s ease, box-shadow .2s ease;
  }
  .btn-outline:hover{ box-shadow:0 6px 14px rgba(16,24,40,.08); }

  .cardish{
    background:var(--card); border:1px solid var(--border); border-radius:14px; padding:10px; box-shadow: var(--shadow-card);
    display:flex; align-items:center; gap:12px;
    transition: background-color .2s ease, border-color .2s ease, box-shadow .2s ease, color .2s ease;
  }

  .chips{ display:flex; gap:10px; align-items:center; flex-wrap:wrap; }
  .grow{ flex:1; }
  .inp{
    padding:8px 10px; border:1px solid var(--border); border-radius:10px; min-width:200px; background:var(--card); color:var(--text-primary);
    transition: border-color .2s ease, box-shadow .2s ease, background-color .2s ease, color .2s ease;
  }
  .inp:focus{ border-color: color-mix(in oklab, var(--green) 35%, var(--border)); box-shadow:0 0 0 3px color-mix(in oklab, var(--green) 16%, transparent); outline:none; }

  .orders{ display:grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap:14px; }
  @media (max-width: 920px){ .orders{ grid-template-columns: 1fr; } }

  .order-card{
    background:var(--card); border:1px solid var(--border); border-radius:16px; padding:12px; box-shadow: var(--shadow-card);
    transition: background-color .2s ease, border-color .2s ease, box-shadow .2s ease, color .2s ease;
  }

  .order-head{ display:flex; align-items:center; gap:10px; margin-bottom:10px; color: var(--text-primary); }
  .order-head .id{ font-weight:800; color: color-mix(in oklab, var(--green) 60%, var(--text-primary)); }
  .order-head .date{ color:var(--muted); font-size:12px; }
  .order-head .total{ font-weight:800; }

  .buyer{
    display:flex; align-items:center; gap:10px; padding:10px;
    border:1px dashed var(--border); border-radius:12px;
    background: color-mix(in oklab, var(--surface-2) 86%, transparent);
    transition: background-color .2s ease, border-color .2s ease, color .2s ease;
  }
  .buyer .buyer-name{ font-weight:700; color: var(--text-primary); }
  .buyer .buyer-email{ color:var(--muted); font-size:12px; }

  .spacer{ flex:1; }

  .items{ list-style:none; padding:0; margin:12px 0 0; display:flex; flex-direction:column; gap:8px; }
  .item{
    display:flex; align-items:flex-start; gap:10px; border:1px solid var(--border); border-radius:12px; padding:8px; background: var(--card);
    transition: background-color .2s ease, border-color .2s ease, color .2s ease;
  }
  .thumb{
    width:56px; height:56px; border-radius:10px; object-fit:cover; border:1px solid var(--border); background: var(--surface-2);
  }
  .thumb.ph{ display:grid; place-items:center; color: var(--thumb-ph); font-size:22px; }

  .item .meta{ display:flex; flex-direction:column; gap:4px; }
  .item .meta .name{ font-weight:700; color: var(--text-primary); }
  .item .meta .sub{ color:var(--muted); font-size:12px; }

  .subtot{ font-weight:700; color: var(--text-primary); }

  /* --- Review row --- */
  .review-row{
    display:flex; align-items:center; gap:6px; margin-top:6px; flex-wrap:wrap;
  }
  .stars{ line-height:1; font-size:14px; }
  .stars .on{ color:#f59e0b; } /* amber-ish */
  .review-comment{ width:100%; color: var(--text-primary); background: var(--surface-2); border:1px dashed var(--border); border-radius:8px; padding:6px 8px; font-size:12px; }

  /* ================= Modal ================= */
  .modal-backdrop{ position:fixed; inset:0; background:rgba(0,0,0,.35); display:grid; place-items:center; z-index:50; }
  :root[data-theme="dark"] .modal-backdrop{ background:rgba(0,0,0,.6); }

  .modal{
    width:min(560px, 92vw); background:var(--card); border-radius:16px; border:1px solid var(--border);
    box-shadow: var(--shadow-elev); color: var(--text-primary);
    transition: background-color .2s ease, border-color .2s ease, color .2s ease, box-shadow .2s ease;
  }
  .modal header{
    display:flex; align-items:center; justify-content:space-between; padding:12px 14px; border-bottom:1px solid var(--border);
  }
  .modal .content{
    padding:14px; display:grid; grid-template-columns: 88px 1fr; gap:14px;
  }
  .avatar-xl{
    width:88px; height:88px; border-radius:999px; object-fit:cover; border:1px solid var(--border);
    background: var(--surface-2); display:grid; place-items:center; font-size:38px; color: var(--thumb-ph);
  }

  .grid2{ display:grid; grid-template-columns: 1fr 1fr; gap:10px; }
`}</style>

    </div>
  );
}

/* tiny components */
function Chip({ label, value }) {
  return <div className="chip"><span className="lbl">{label}</span> <span>{value}</span></div>;
}
function Avatar({ url, name }) {
  if (url) return <img className="avatar-xl" src={API + url} alt={name || "avatar"} />;
  const initials = (name || "").split(" ").map(s => s[0]).filter(Boolean).slice(0,2).join("").toUpperCase();
  return <div className="avatar-xl">{initials || "👤"}</div>;
}
function ProfileModal({ profile, onClose }) {
  const addr = profile?.address || {};
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e)=>e.stopPropagation()}>
        <header>
          <strong>Buyer Profile</strong>
          <button className="btn-outline" onClick={onClose}>Close</button>
        </header>
        <div className="content">
          <Avatar url={profile?.avatarUrl} name={profile?.fullName || profile?.email} />
          <div>
            <div style={{fontWeight:800, fontSize:16}}>{profile?.fullName || "—"}</div>
            <div style={{color:"#6b7280"}}>{profile?.email}</div>
            <div className="grid2" style={{marginTop:10}}>
              <div><div style={{color:"#6b7280"}}>Phone</div><div>{profile?.phone || "—"}</div></div>
              <div><div style={{color:"#6b7280"}}>Payment</div><div>{profile?.buyer?.preferredPaymentMethod || "—"}</div></div>
              <div style={{gridColumn:"1 / -1"}}>
                <div style={{color:"#6b7280"}}>Address</div>
                <div>{[addr.line1, addr.line2, addr.city, addr.state, addr.pincode].filter(Boolean).join(", ") || "—"}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
function Skeleton() {
  return (
    <div className="orders">
      {Array.from({ length: 4 }).map((_, i) => (
        <div className="order-card" key={i} style={{opacity:.7}}>
          <div className="order-head">
            <div className="id" style={{width:90, height:12, background:"#eef2f7", borderRadius:6}}/>
            <div className="date" style={{width:120, height:12, background:"#eef2f7", borderRadius:6}}/>
            <div className="spacer" />
            <div className="total" style={{width:80, height:12, background:"#eef2f7", borderRadius:6}}/>
          </div>
          <div className="buyer" style={{gap:12}}>
            <div className="avatar-xl" />
            <div style={{flex:1}}>
              <div style={{width:"60%", height:12, background:"#eef2f7", borderRadius:6, marginBottom:6}}/>
              <div style={{width:"80%", height:10, background:"#eef2f7", borderRadius:6}}/>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
function Stars({ value = 0 }) {
  const v = Math.max(0, Math.min(5, Number(value) || 0));
  return (
    <span className="stars" aria-label={`${v} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i} className={i < v ? "on" : ""} aria-hidden="true">
          {i < v ? "★" : "☆"}
        </span>
      ))}
    </span>
  );
}
function shortId(id){ if(!id) return "—"; const s=String(id); return `${s.slice(0,6)}…${s.slice(-4)}`; }
function formatDate(d){ const dt=new Date(d); return isNaN(dt)?"—":dt.toLocaleString(); }