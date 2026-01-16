// src/pages/FarmerDashboard.jsx
import { useEffect, useRef, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { io } from "socket.io-client";

// Accept both plain and /api backends
const RAW_API = process.env.REACT_APP_API_BASE || "http://localhost:5000";
const API = RAW_API.endsWith("/api") ? RAW_API : RAW_API; // if you mount at /api, set REACT_APP_API_BASE=http://localhost:5000/api

export default function FarmerDashboard() {
  const nav = useNavigate();
  const [dashboard, setDashboard] = useState(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const [profileName, setProfileName] = useState("");
  const [showChat, setShowChat] = useState(false);

  const role = (localStorage.getItem("userRole") || "").toLowerCase();
  const email = (localStorage.getItem("userEmail") || localStorage.getItem("email") || "").trim();

  useEffect(() => {
    if (!email) { nav("/login", { replace: true }); return; }
    if (role && role !== "farmer") { nav("/buyer", { replace: true }); return; }

    let alive = true;
    const safeJson = async (res) => {
      const ct = res.headers.get("content-type") || "";
      if (ct.includes("application/json")) return res.json();
      const t = await res.text();
      try { return JSON.parse(t); } catch { return { success: false, _raw: t }; }
    };

    (async () => {
      try {
        setLoading(true);
        setErr("");

        // 1) Base dashboard (recentActivities, etc.)
        const dRes = await fetch(`${API}/farmer/${encodeURIComponent(email)}`);
        if (!dRes.ok) throw new Error(`GET /farmer/${email} failed (${dRes.status})`);
        const dJson = await safeJson(dRes);
        if (!dJson?.success) throw new Error(dJson?.message || "Failed to load dashboard");

        // 2) Metrics
        const mRes = await fetch(`${API}/farmer/metrics?email=${encodeURIComponent(email)}`);
        if (!mRes.ok) throw new Error(`GET /farmer/metrics failed (${mRes.status})`);
        const mJson = await safeJson(mRes);
        if (!mJson?.success) throw new Error(mJson?.message || "Failed to load metrics");

        // Merge without renaming keys accidentally
        const d = dJson.dashboard || {};
        const merged = {
          ...d,
          totalListings: mJson.totalListings ?? d.totalListings ?? 0,
          activeListings: mJson.activeListings ?? d.activeListings ?? 0,
          soldListings: mJson.soldListings ?? d.soldListings ?? 0,
          orders: mJson.totalOrders ?? d.orders ?? 0,
          revenue: mJson.revenue ?? d.revenue ?? 0,
          averageRating: mJson.averageRating ?? d.averageRating ?? 0,
          topProduct: mJson.topProduct ?? d.topProduct ?? "N/A",
        };

        if (alive) setDashboard(merged);
      } catch (e) {
        if (alive) setErr(e.message || "Server error while fetching dashboard data");
      } finally {
        if (alive) setLoading(false);
      }

      // Profile name (best-effort)
      try {
        const pRes = await fetch(`${API}/profile/${encodeURIComponent(email)}`);
        if (pRes.ok) {
          const pJson = await pRes.json();
          if (pJson?.success && pJson.profile?.fullName) setProfileName(pJson.profile.fullName);
        }
      } catch { /* ignore profile fetch errors silently */ }
    })();

    return () => { alive = false; };
  }, [email, role, nav]);

  const logout = () => {
    localStorage.removeItem("userEmail");
    localStorage.removeItem("email");
    localStorage.removeItem("userRole");
    nav("/login", { replace: true });
  };

  if (err) return <ErrorState err={err} logout={logout} />;
  if (loading || !dashboard) return <LoadingState logout={logout} />;

  return (
    <div className="container dashboard">
      <aside className="sidebar">
        <div className="sb-header">
          <div className="sb-icon">🌾</div>
          <div>
            <h3>Farmer Menu</h3>
            <p>{profileName || email}</p>
          </div>
        </div>
        <nav className="sb-nav">
          <Link to="/farmer" aria-current="page">🏠 Dashboard</Link>
          <Link to="/add-product">➕ Add Product</Link>
          <Link to="/farmer/my-products">📦 My Products</Link>
          <Link to="/farmer/orders">📑 Orders</Link>
          <Link to="/farmer/profile">👤 Profile</Link>
        </nav>
      </aside>

      <main className="main-content">
        <div className="header-row">
          <h2>Welcome, <span>{profileName || email}</span></h2>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn" onClick={() => setShowChat(true)}>Open Messages</button>
            <button className="btn" onClick={logout}>Logout</button>
          </div>
        </div>

        {/* STATS */}
        <section className="stats">
          <Card value={dashboard.totalListings} label="Total Listings" />
          <Card value={dashboard.activeListings} label="Active Listings" />
          <Card value={dashboard.soldListings} label="Sold Units" />
          <Card value={dashboard.orders} label="Total Orders" />
          <Card value={`₹${Number(dashboard.revenue || 0).toLocaleString("en-IN")}`} label="Total Revenue" />
          <Card value={dashboard.profileViews || 0} label="Profile Views" />
          <Card value={dashboard.averageRating || 0} label="Average Rating" />
          <Card value={dashboard.topProduct || "N/A"} label="Top Product" />
        </section>

        {/* Recent Activities (Timeline) */}
        <section className="card block">
          <div className="section-head">
            <h3>Recent Activities</h3>
            <Link to="/my-products" className="text-link">Manage listings →</Link>
          </div>

          {dashboard.recentActivities?.length ? (
            <ol className="timeline">
              {dashboard.recentActivities.slice(-12).reverse().map((a, i) => {
                const ico = activityIcon(a.action);
                return (
                  <li key={i} className="tl-item">
                    <div className={`tl-marker ${ico.className}`} aria-hidden>
                      <span className="tl-emoji">{ico.emoji}</span>
                    </div>
                    <div className="tl-body">
                      <div className="tl-title">
                        <span className="tl-action">{a.action}</span>
                        {a.productName && <span className="tl-product"> · {a.productName}</span>}
                      </div>
                      <div className="tl-meta">
                        {formatWhen(a.timestamp)}
                        {a.orderId ? <span className="tl-order"> · Order {a.orderId}</span> : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <Empty text="No recent activities yet." />
          )}
        </section>

        {/* Notifications */}
        <section className="section">
          <h3>Notifications</h3>
          {dashboard.notifications?.length ? (
            <ul>
              {dashboard.notifications.slice(-5).reverse().map((n, i) => (
                <li key={i} className={`notif ${n.read ? "read" : "unread"}`}>
                  <strong>{n.title}</strong>
                  <p>{n.message}</p>
                  <span className="timestamp">
                    {n.timestamp ? new Date(n.timestamp).toLocaleString() : ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>No notifications yet.</p>
          )}
        </section>
      </main>

      {/* Floating Messages button */}
      <button
        className="chat-fab"
        onClick={() => setShowChat(v => !v)}
        title="Messages"
        aria-label="Messages"
      >
        💬
      </button>

      {/* Chat Dock */}
      {showChat && (
  <ChatDock
    apiBase={API}
    meEmail={email}
    onClose={() => setShowChat(false)}
    initialPeer={showChat.peer || ""}
    initialOrderId={showChat.orderId || ""}
  />
)}


      {styles()}
    </div>
  );
}

/* ---------- Reusable Components ---------- */
function Card({ value, label }) {
  return (
    <div className="stat-card">
      <h3>{value}</h3>
      <p>{label}</p>
    </div>
  );
}
function LoadingState({ logout }) {
  return (
    <div className="container dashboard">
      <aside className="sidebar"></aside>
      <main className="main-content">
        <div className="header-row">
          <h2>Farmer Dashboard</h2>
          <button className="btn" onClick={logout}>Logout</button>
        </div>
        <p>Loading…</p>
      </main>
      {styles()}
    </div>
  );
}
function ErrorState({ err, logout }) {
  return (
    <div className="container dashboard">
      <aside className="sidebar"></aside>
      <main className="main-content">
        <div className="header-row">
          <h2>Farmer Dashboard</h2>
          <button className="btn" onClick={logout}>Logout</button>
        </div>
        <div role="alert" className="alert error">{err}</div>
      </main>
      {styles()}
    </div>
  );
}
function Empty({ text = "Nothing here yet." }) {
  return <div className="muted" style={{ padding: "8px 2px" }}>{text}</div>;
}

/* ---------- Timeline helpers ---------- */
function activityIcon(action = "") {
  const a = action?.toLowerCase?.() || "";
  if (a.includes("new order"))      return { emoji: "🛒", className: "is-order" };
  if (a.includes("order"))          return { emoji: "📦", className: "is-order" };
  if (a.includes("new listing") || a.includes("added"))
                                     return { emoji: "🌱", className: "is-add" };
  if (a.includes("updated") || a.includes("quantity"))
                                     return { emoji: "✏️", className: "is-edit" };
  if (a.includes("deactivated") || a.includes("stock depleted"))
                                     return { emoji: "⚠️", className: "is-warn" };
  if (a.includes("revenue"))        return { emoji: "💰", className: "is-money" };
  return { emoji: "✅", className: "is-default" };
}
function formatWhen(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  const isToday = new Date().toDateString() === d.toDateString();
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const date = d.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" });
  return isToday ? `Today · ${time}` : `${date} · ${time}`;
}

/* ---------- Chat Dock (Messages Portal) ---------- */
/** Instagram-like Messages Dock.
 *  Works with:
 *   - GET  /chat/peers?email=<me>
 *   - GET  /chat/history?email=<me>&peer=<peer>&orderId?&before?&limit?
 *   - POST /chat/read { email:<me>, peer:<peer>, orderId? }
 *   - WS   identify(email), message:send({to,text,orderId?}), typing({to,typing})
 */
function ChatDock({ apiBase, meEmail, onClose }) {
  const [peers, setPeers] = useState([]);                 // [{peer,lastMessage,lastAt,unread}]
  const [activePeer, setActivePeer] = useState("");
  const [activeOrderId, setActiveOrderId] = useState(""); // optional, if server supports per-order
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState("");
  const [hasMore, setHasMore] = useState(true);
  const [typing, setTyping] = useState(false);

  const listRef = useRef(null);
  const oldestRef = useRef(null);
  const fetchingRef = useRef(false);
  const socketRef = useRef(null);

  const scrollBottom = () =>
    requestAnimationFrame(() => { if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight; });
  // Helper: fetch user's display name
  const fetchPeerName = useCallback(async (email) => {
  try {
    const res = await fetch(`${apiBase}/profile/${encodeURIComponent(email)}`);
    const d = await res.json();
    if (d.success && d.profile?.fullName) return d.profile.fullName;
  } catch {}
  return email.split("@")[0];
}, [apiBase]);

  // Load conversation peers for sidebar
  useEffect(() => {
  if (!meEmail) return;
  fetch(`${apiBase}/chat/peers?email=${encodeURIComponent(meEmail)}`)
    .then(r => r.json())
    .then(async d => {
      if (!d?.success || !Array.isArray(d.peers)) return;
      const withNames = await Promise.all(
        d.peers.map(async p => ({
          ...p,
          peerName: await fetchPeerName(p.peer),
        }))
      );
      setPeers(withNames);
    })
    .catch(console.error);
}, [apiBase, meEmail, fetchPeerName]);


  // Socket connect
  useEffect(() => {
    if (!meEmail) return;
    const s = io(apiBase, { transports: ["websocket"] });
    socketRef.current = s;
    s.on("connect", () => s.emit("identify", meEmail));

    s.on("message:new", (m) => {
    const orderMatch = (activeOrderId || "") === (m.orderId || "");
    if (m.from === activePeer && orderMatch) {
      setMsgs(cur => [...cur, m]);
      scrollBottom();
    }
    if (m.from !== meEmail) {
      setPeers(cur => {
        const existing = cur.find(p => p.peer === m.from);
        const unread = existing ? (existing.unread || 0) + 1 : 1;
        return upsertPeer(cur, {
  peer: m.from,
  peerName: existing?.peerName || m.from.split("@")[0],
  lastMessage: m.text,
  lastAt: m.createdAt,
  unread
});

        });
      }
    });


    s.on("message:ack", (m) => {
      const peerSide = m.to === meEmail ? m.from : m.to;
      const orderMatch = (activeOrderId || "") === (m.orderId || "");
      if (peerSide === activePeer && orderMatch) {
        setMsgs(cur => [...cur, m]); scrollBottom();
      }
      setPeers(cur => upsertPeer(cur, {
  peer: peerSide,
  peerName: cur.find(p => p.peer === peerSide)?.peerName || peerSide.split("@")[0],
  lastMessage: m.text,
  lastAt: m.createdAt,
  unread: 0
}));

    });

    s.on("typing", ({ from, typing }) => {
      if (from === activePeer) setTyping(!!typing);
    });

    return () => s.disconnect();
    // eslint-disable-next-line
  }, [apiBase, meEmail, activePeer, activeOrderId]);

  // Load history when peer/order changes
  useEffect(() => {
    if (!activePeer) return;
    setMsgs([]); setHasMore(true); oldestRef.current = null;
    loadMore();
    const t = setTimeout(() => markRead(), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line
  }, [activePeer, activeOrderId]);
  const activePeerName =
  peers.find(p => p.peer === activePeer)?.peerName ||
  (activePeer ? activePeer.split("@")[0] : "");

  function upsertPeer(list, p) {
    const i = list.findIndex(x => x.peer === p.peer);
    if (i === -1) return [p, ...list].sort((a,b)=>new Date(b.lastAt)-new Date(a.lastAt));
    const next = [...list]; next[i] = { ...next[i], ...p };
    return next.sort((a,b)=>new Date(b.lastAt)-new Date(a.lastAt));
  }

  async function loadMore() {
    if (!activePeer || fetchingRef.current || !hasMore) return;
    fetchingRef.current = true;
    const before = oldestRef.current ? `&before=${encodeURIComponent(oldestRef.current)}` : "";
    const orderQ = activeOrderId ? `&orderId=${encodeURIComponent(activeOrderId)}` : "";
    const url = `${apiBase}/chat/history?email=${encodeURIComponent(meEmail)}&peer=${encodeURIComponent(activePeer)}${orderQ}${before}&limit=25`;
    const d = await (await fetch(url)).json();
    if (d.success) {
      const older = (d.messages || []).reverse();
      if (!older.length) setHasMore(false);
      setMsgs(prev => [...prev, ...older]);
      if (older.length) oldestRef.current = older[0].createdAt;
      scrollBottom();
    }
    fetchingRef.current = false;
  }

  async function markRead() {
    await fetch(`${apiBase}/chat/read`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: meEmail, peer: activePeer, orderId: activeOrderId }),
    });
    setPeers(cur => cur.map(p => p.peer === activePeer ? { ...p, unread: 0 } : p));
  }

  function send() {
    const text = input.trim();
    if (!text || !activePeer) return;
    socketRef.current?.emit("typing", { to: activePeer, typing: false });
    socketRef.current?.emit("message:send", { to: activePeer, text, orderId: activeOrderId });
    setInput("");
  }

  return (
    <div className="chat-dock" role="dialog" aria-label="Messages">
      <header className="cd-header">
        <strong>Messages</strong>
        <button onClick={onClose} className="cd-close" aria-label="Close">✕</button>
      </header>

      <div className="cd-body">
        {/* peers */}
        <aside className="cd-peers">
          <div className="cd-peers-head">Conversations</div>
          {peers.length === 0 && <div className="cd-empty">No conversations yet.</div>}
          {peers.map(p => (
            <button
              key={p.peer}
              onClick={() => { setActivePeer(p.peer); setActiveOrderId(""); }}
              className={`cd-peer ${activePeer === p.peer && !activeOrderId ? "is-active" : ""}`}
              title={p.peer}
            >
              <div className="cd-peer-name">{p.peerName || p.peer}</div>
              <div className="cd-peer-sub">
                <span className="cd-peer-last">{p.lastMessage || "—"}</span>
                {p.unread > 0 && <span className="cd-badge">{p.unread}</span>}
              </div>
            </button>
          ))}
        </aside>

        {/* thread */}
        <section className="cd-thread">
          {!activePeer ? (
            <div className="cd-empty">Pick a conversation to start chatting.</div>
          ) : (
            <>
              <div className="cd-thread-head">
                <div className="cd-thread-title">
                  {activePeerName}{activeOrderId ? ` · Order #${String(activeOrderId).slice(-6).toUpperCase()}` : ""}
                </div>
                {typing && <div className="cd-typing">typing…</div>}
              </div>

              <div
                ref={listRef}
                className="cd-messages"
                onScroll={(e)=>{ if (e.currentTarget.scrollTop < 40) loadMore(); }}
              >
                {msgs.map((m, i) => {
                  const mine = m.from === meEmail;
                  return (
                    <div key={m._id || i} className={`cd-msg ${mine ? "mine" : ""}`}>
                      <div className="cd-bubble">{m.text}</div>
                      <div className="cd-time">{new Date(m.createdAt).toLocaleString()}</div>
                    </div>
                  );
                })}
              </div>

              <div className="cd-composer">
                <textarea
                  value={input}
                  onChange={(e)=>setInput(e.target.value)}
                  onKeyDown={(e)=>{
                    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
                    else socketRef.current?.emit("typing", { to: activePeer, typing: true });
                  }}
                  placeholder={`Message ${activePeerName}…`}
                />
                <button onClick={send} disabled={!input.trim()} className="cd-send">Send</button>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Scoped styles for the dock */}
      <style>{`
        .chat-dock {
  position: fixed;
  right: 18px;
  bottom: 86px;
  width: 860px;
  max-width: calc(100vw - 28px);
  max-height: 80vh;              /* ⬅ dynamic height based on screen */
  background: var(--surface-1);
  border: 1px solid var(--border-soft);
  border-radius: 16px;
  box-shadow: var(--shadow-md);
  z-index: 50;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.cd-body {
  display: grid;
  grid-template-columns: 280px 1fr;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.cd-thread {
  display: flex;
  flex-direction: column;
  overflow: hidden;             /* keep scroll inside messages */
}

.cd-messages {
  flex: 1;
  overflow-y: auto;             /* ✅ scroll only the messages area */
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* typing area fix */
.cd-composer {
  display: flex;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid var(--border-soft);
  background: var(--surface-1);
  position: sticky;
  bottom: 0;
}

.cd-composer textarea {
  flex: 1;
  resize: vertical;             /* ✅ allow vertical resizing */
  min-height: 44px;
  max-height: 120px;            /* cap expansion */
  padding: 10px;
  border-radius: 10px;
  border: 1px solid var(--border-soft);
  overflow-y: auto;
}

        .cd-header { display:flex; align-items:center; justify-content:space-between; padding:10px 12px;
          border-bottom:1px solid var(--border-soft); background: var(--accent-2); }
        .cd-close { background:transparent;border:none;font-size:18px;cursor:pointer; }
        .cd-body { display:grid; grid-template-columns: 280px 1fr; flex:1; min-height:0; }
        .cd-peers { border-right:1px solid var(--border-soft); overflow:auto; background: var(--surface-2); }
        .cd-peers-head { padding:10px 12px; font-weight:700; color: var(--text-strong); }
        .cd-peer { width:100%; text-align:left; background:transparent; border:none; border-top:1px solid var(--border-soft);
          padding:10px 12px; cursor:pointer; }
        .cd-peer.is-active { background: var(--accent-nav-active); }
        .cd-peer-name { font-weight:700; color: var(--text-primary); }
        .cd-peer-sub { display:flex; align-items:center; justify-content:space-between; gap:8px; color: var(--text-muted); font-size:12px; }
        .cd-badge { background:#16a34a; color:#fff; border-radius:10px; padding:1px 8px; font-weight:700; }
        .cd-thread { display:flex; flex-direction:column; min-width:0; }
        .cd-thread-head { padding:10px 12px; border-bottom:1px solid var(--border-soft); display:flex; justify-content:space-between; }
        .cd-thread-title { font-weight:700; }
        .cd-typing { font-size:12px; opacity:.7; }
        .cd-messages { flex:1; overflow:auto; padding:12px; display:flex; flex-direction:column; gap:8px; }
        .cd-msg { max-width:72%; }
        .cd-msg.mine { align-self:flex-end; text-align:right; }
        .cd-bubble { display:inline-block; padding:10px 12px; border-radius:12px;
          background: linear-gradient(145deg, color-mix(in oklab, var(--surface-1) 90%, var(--accent-2)), var(--surface-1));
          border:1px solid var(--border-soft);
        }
        .cd-msg.mine .cd-bubble {
          background: color-mix(in oklab, var(--primary) 14%, var(--surface-1));
          border-color: color-mix(in oklab, var(--primary) 40%, var(--border-soft));
        }
        .cd-time { font-size:11px; opacity:.6; margin-top:4px; }
        .cd-composer { display:flex; gap:8px; padding:10px 12px; border-top:1px solid var(--border-soft); }
        .cd-composer textarea { flex:1; resize:none; height:44px; padding:10px; border-radius:10px; border:1px solid var(--border-soft); }
        .cd-send { background: var(--primary); color:#fff; border:none; padding:0 16px; border-radius:10px; font-weight:700; cursor:pointer; }
        @media (max-width: 900px) {
          .chat-dock { width: calc(100vw - 28px); height: 70vh; bottom: 88px; right: 14px; }
          .cd-body { grid-template-columns: 1fr; }
          .cd-peers { display:none; } /* mobile: thread only */
        }
      `}</style>
    </div>
  );
}

/* ---------- Styles (UI/UX refined & dark-mode ready) ---------- */
function styles() {
  return (
    <style>{`
  /* ========= Theme tokens (scoped) ========= */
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

    /* Accents used in gradients / badges */
    --accent-1: #c7f9cc;
    --accent-2: #e9fce6;
    --accent-nav-bg: #f9fdf9;
    --accent-nav-hover: #dff7e0;
    --accent-nav-active: #c6f5cc;

    /* Timeline rail & body */
    --rail-1: #dfeee3;
    --rail-2: #cfe6d6;
    --tl-body-border: #e8efe9;
    --tl-body-hover: #cfead5;

    /* Notifications & alerts */
    --notif-unread-bg: #fff8e5;
    --notif-unread-bar: #f3a847;
    --notif-read-bg: #f9f9f9;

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

    --rail-1: color-mix(in oklab, #2f8d46 14%, transparent);
    --rail-2: color-mix(in oklab, #2f8d46 26%, transparent);
    --tl-body-border: rgba(255,255,255,0.12);
    --tl-body-hover: color-mix(in oklab, #4ccb79 28%, transparent);

    --notif-unread-bg: color-mix(in oklab, #f3a847 16%, transparent);
    --notif-unread-bar: #f3a847;
    --notif-read-bg: rgba(255,255,255,0.04);

    --error-text: #ffb5c0;
    --error-bg: color-mix(in oklab, #b00020 26%, transparent);
    --error-border: color-mix(in oklab, #ff6b81 40%, transparent);
  }

  /* ========= Layout & containers ========= */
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

  /* ========= Timeline ========= */
  .card.block { border: 1px solid var(--border-soft); border-radius: 14px; padding: 14px; }
  .section-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
  .text-link { text-decoration: none; font-weight: 700; color: var(--primary); }

  .timeline { list-style: none; margin: 0; padding: 6px 0 0 2px; position: relative; }
  .timeline::before {
    content: ""; position: absolute; top: 0; bottom: 0; left: 14px; width: 2px;
    background: linear-gradient(var(--rail-1), var(--rail-2)); border-radius: 2px;
  }
  .tl-item { position: relative; display: grid; grid-template-columns: 32px 1fr; gap: 10px; padding: 8px 6px; animation: tlFade 280ms ease both; }
  @keyframes tlFade { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }

  .tl-marker {
    z-index: 1; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center;
    background: var(--surface-1); border: 2px solid var(--border-subtle); box-shadow: 0 6px 14px rgba(10, 25, 10, .08);
  }
  .tl-marker.is-add   { border-color: #a7e3b4; background: color-mix(in oklab, #a7e3b4 18%, transparent); }
  .tl-marker.is-order { border-color: #bcd7ff; background: color-mix(in oklab, #bcd7ff 18%, transparent); }
  .tl-marker.is-edit  { border-color: #ffe2a8; background: color-mix(in oklab, #ffe2a8 18%, transparent); }
  .tl-marker.is-warn  { border-color: #ffb6a8; background: color-mix(in oklab, #ffb6a8 18%, transparent); }
  .tl-marker.is-money { border-color: #c4f0c8; background: color-mix(in oklab, #c4f0c8 18%, transparent); }
  .tl-marker.is-default { border-color: #e5e7eb; background: var(--surface-1); }

  .tl-emoji { font-size: 14px; line-height: 1; }

  .tl-body {
    background: var(--surface-1);
    border: 1px solid var(--tl-body-border);
    border-radius: 12px; padding: 10px 12px;
    box-shadow: 0 6px 16px rgba(16, 24, 40, .06);
    transition: transform .06s ease, box-shadow .2s ease, border-color .2s ease, background-color .2s ease;
  }
  .tl-body:hover { transform: translateY(-1px); border-color: var(--tl-body-hover); box-shadow: 0 12px 24px rgba(16, 24, 40, .08); }
  .tl-title { font-weight: 700; color: var(--text-strong); line-height: 1.2; }
  .tl-product, .tl-meta { color: var(--text-muted); }
  .tl-order { color: color-mix(in oklab, var(--text-primary) 86%, #4b5563); font-weight: 600; }

  /* ========= Notifications & Alerts ========= */
  .section { margin-top: 16px; }
  .notif.unread { background: var(--notif-unread-bg); border-left: 4px solid var(--notif-unread-bar); padding: 10px 12px; border-radius: 8px; margin-bottom: 8px; }
  .notif.read { background: var(--notif-read-bg); padding: 10px 12px; border-radius: 8px; margin-bottom: 8px; }

  .alert.error { color: var(--error-text); background: var(--error-bg); border:1px solid var(--error-border); padding:10px 12px; border-radius:8px; margin-top:12px; }

  /* ========= Floating Messages FAB ========= */
  .chat-fab{
    position: fixed; right: 22px; bottom: 22px; width: 54px; height: 54px;
    border-radius: 50%; border: none; box-shadow: var(--shadow-md);
    background: var(--primary); color:#fff; font-size:22px; display:grid; place-items:center;
    cursor: pointer; z-index: 40;
  }
  .chat-fab:hover{ filter: brightness(1.05); transform: translateY(-1px); }

  /* ========= Responsive ========= */
  @media (max-width: 900px) { .dashboard { grid-template-columns: 1fr; } .sidebar { display: none; } }
  @media (max-width: 560px) {
    .timeline::before { left: 12px; }
    .tl-item { grid-template-columns: 28px 1fr; }
    .tl-marker { width: 24px; height: 24px; }
  }
`}</style>
  );
}