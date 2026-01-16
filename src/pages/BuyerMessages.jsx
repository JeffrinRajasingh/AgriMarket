import { useEffect, useRef, useState, useCallback } from "react";
import { Link, useLocation } from "react-router-dom";
import { io } from "socket.io-client";

const API = process.env.REACT_APP_API_BASE || "http://localhost:5000";

export default function BuyerMessages() {
  const location = useLocation();
  const me = (
    localStorage.getItem("userEmail") ||
    localStorage.getItem("email") ||
    "buyer@example.com"
  ).toLowerCase();

  const [meName, setMeName] = useState(""); // display name for current buyer
  const qs = new URLSearchParams(location.search);
  const initialPeer = (qs.get("peer") || "").toLowerCase();
  const initialOrder = qs.get("orderId") || "";

  const [peers, setPeers] = useState([]); // [{peer, peerName, lastMessage, lastAt, unread}]
  const [activePeer, setActivePeer] = useState(initialPeer);
  const [activeOrderId, setActiveOrderId] = useState(initialOrder);
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState("");
  const [hasMore, setHasMore] = useState(true);

  const listRef = useRef(null);
  const oldestRef = useRef(null);
  const fetchingRef = useRef(false);
  const socketRef = useRef(null);

  const scrollToBottom = () =>
    requestAnimationFrame(() => {
      if (listRef.current)
        listRef.current.scrollTop = listRef.current.scrollHeight;
    });

  // 🔹 Fetch own profile name
  useEffect(() => {
    fetch(`${API}/profile/${me}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.profile?.fullName)
          setMeName(data.profile.fullName);
        else setMeName(me.split("@")[0]);
      })
      .catch(() => setMeName(me.split("@")[0]));
  }, [me]);

  // 🔹 Helper to fetch peer names
  async function fetchPeerName(email) {
    try {
      const res = await fetch(`${API}/profile/${email}`);
      const data = await res.json();
      if (data.success && data.profile?.fullName) return data.profile.fullName;
    } catch {}
    return email.split("@")[0];
  }

  // 🔹 Load peers with names
  useEffect(() => {
    fetch(`${API}/chat/peers?email=${encodeURIComponent(me)}`)
      .then((r) => r.json())
      .then(async (d) => {
        if (d.success && Array.isArray(d.peers)) {
          const peersWithNames = await Promise.all(
            d.peers.map(async (p) => ({
              ...p,
              peerName: await fetchPeerName(p.peer),
            }))
          );
          setPeers(peersWithNames);
        }
      })
      .catch(console.error);
  }, [me]);

  // 🔹 Socket setup
  useEffect(() => {
    const s = io(API, { transports: ["websocket"] });
    socketRef.current = s;
    s.on("connect", () => s.emit("identify", me));

    // New message handler
    s.on("message:new", (m) => {
      const orderMatch = (activeOrderId || "") === (m.orderId || "");
      if (m.from === activePeer && orderMatch) {
        setMsgs((cur) => [...cur, m]);
        scrollToBottom();
      }
      if (m.from !== me) {
        setPeers((cur) => {
          const existing = cur.find((p) => p.peer === m.from);
          const unread = existing ? (existing.unread || 0) + 1 : 1;
          return upsertPeer(cur, {
            peer: m.from,
            peerName: existing?.peerName || m.from.split("@")[0],
            lastMessage: m.text,
            lastAt: m.createdAt,
            unread,
          });
        });
      }
    });

    // Sent message confirmation
    s.on("message:ack", (m) => {
      const peerside = m.to === me ? m.from : m.to;
      const orderMatch = (activeOrderId || "") === (m.orderId || "");
      if (peerside === activePeer && orderMatch) {
        setMsgs((cur) => [...cur, m]);
        scrollToBottom();
      }
      setPeers((cur) =>
        upsertPeer(cur, {
          peer: peerside,
          peerName:
            cur.find((p) => p.peer === peerside)?.peerName ||
            peerside.split("@")[0],
          lastMessage: m.text,
          lastAt: m.createdAt,
          unread: 0,
        })
      );
    });

    return () => s.disconnect();
  }, [me, activePeer, activeOrderId]);

  // 🔹 Helper to merge peers
  function upsertPeer(list, p) {
    const i = list.findIndex((x) => x.peer === p.peer);
    if (i === -1)
      return [p, ...list].sort(
        (a, b) => new Date(b.lastAt) - new Date(a.lastAt)
      );
    const next = [...list];
    next[i] = { ...next[i], ...p };
    return next.sort((a, b) => new Date(b.lastAt) - new Date(a.lastAt));
  }

  // 🔹 Load more messages (useCallback for stability)
  const loadMore = useCallback(async () => {
    if (!activePeer || fetchingRef.current || !hasMore) return;
    fetchingRef.current = true;
    const before = oldestRef.current
      ? `&before=${encodeURIComponent(oldestRef.current)}`
      : "";
    const orderQ = activeOrderId
      ? `&orderId=${encodeURIComponent(activeOrderId)}`
      : "";
    const url = `${API}/chat/history?email=${encodeURIComponent(
      me
    )}&peer=${encodeURIComponent(activePeer)}${orderQ}${before}&limit=30`;
    const d = await (await fetch(url)).json();
    if (d.success) {
      const older = (d.messages || []).reverse();
      if (!older.length) setHasMore(false);
      setMsgs((prev) => [...prev, ...older]);
      if (older.length) oldestRef.current = older[0].createdAt;
      scrollToBottom();
    }
    fetchingRef.current = false;
  }, [activePeer, activeOrderId, hasMore, me]);

  // 🔹 Mark read (useCallback)
  const markRead = useCallback(async () => {
    await fetch(`${API}/chat/read`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: me, peer: activePeer, orderId: activeOrderId }),
    });
    setPeers((cur) =>
      cur.map((p) => (p.peer === activePeer ? { ...p, unread: 0 } : p))
    );
  }, [activePeer, activeOrderId, me]);

  // 🔹 Load chat history when peer changes
  useEffect(() => {
    if (!activePeer) return;
    setMsgs([]);
    setHasMore(true);
    oldestRef.current = null;
    loadMore();
    const t = setTimeout(() => markRead(), 300);
    return () => clearTimeout(t);
  }, [activePeer, activeOrderId, loadMore, markRead]);

  // 🔹 Send message
  function send() {
    const text = input.trim();
    if (!text || !activePeer) return;
    socketRef.current?.emit("message:send", {
      to: activePeer,
      text,
      orderId: activeOrderId,
    });
    setInput("");
  }

  const isDark =
    typeof document !== "undefined" &&
    document.documentElement.getAttribute("data-theme") === "dark";

  return (
    <div className="container dashboard buyer-messages">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sb-header">
          <div className="sb-icon">💬</div>
          <div>
            <h3>Messages</h3>
            <p>{meName}</p>
          </div>
        </div>
        <nav className="sb-nav">
          <Link to="/buyer">🏠 Dashboard</Link>
          <Link to="/buyer/orders">📑 My Orders</Link>
          <Link to="/marketplace">🧺 Browse</Link>
          <Link to="/buyer/messages" aria-current="page">
            💬 Messages
          </Link>
        </nav>

        <div
          style={{
            marginTop: 12,
            borderTop: "1px solid var(--border-soft)",
            paddingTop: 12,
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 8 }}>Conversations</div>
          {peers.length === 0 && (
            <div className="muted">No conversations yet.</div>
          )}
          {peers.map((p) => (
            <button
              key={p.peer}
              onClick={() => {
                setActivePeer(p.peer);
                setActiveOrderId("");
              }}
              className={`sb-thread ${
                activePeer === p.peer && !activeOrderId ? "is-active" : ""
              }`}
              title={p.peerName || p.peer}
              style={{
                width: "100%",
                textAlign: "left",
                padding: "8px 10px",
                borderRadius: 10,
                border: "1px solid var(--border-soft)",
                background: "var(--surface-2)",
                marginBottom: 8,
                cursor: "pointer",
              }}
            >
              <div style={{ fontWeight: 600 }}>{p.peerName || p.peer}</div>
              <div
                style={{
                  fontSize: 12,
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <span
                  style={{
                    maxWidth: 160,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {p.lastMessage || "—"}
                </span>
                {p.unread > 0 && <span className="pill">{p.unread}</span>}
              </div>
            </button>
          ))}
        </div>
      </aside>

      {/* Main chat area */}
      <main className="main-content bm-shell">
        <div className="header-row">
          <h2>
            {activePeer
              ? `Chat with ${
                  peers.find((p) => p.peer === activePeer)?.peerName ||
                  activePeer.split("@")[0]
                }`
              : "Messages"}
          </h2>
        </div>

        {!activePeer ? (
          <p className="muted">
            Choose a conversation from the left, or open “Support” from an
            order.
          </p>
        ) : (
          <div className="bm-thread">
            <div
              ref={listRef}
              className="bm-messages"
              onScroll={(e) => {
                if (e.currentTarget.scrollTop < 60) loadMore();
              }}
            >
              {msgs.map((m, i) => {
                const mine = m.from === me;
                return (
                  <div
                    key={m._id || i}
                    style={{
                      alignSelf: mine ? "flex-end" : "flex-start",
                      maxWidth: "75%",
                    }}
                  >
                    <div
                      style={{
                        background: mine
                          ? isDark
                            ? "#1e293b"
                            : "#e5fbea"
                          : isDark
                          ? "#111827"
                          : "#f1f5f9",
                        padding: "8px 10px",
                        borderRadius: 10,
                        border: "1px solid rgba(0,0,0,.08)",
                      }}
                    >
                      {m.text}
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        opacity: 0.6,
                        marginTop: 2,
                      }}
                    >
                      {new Date(m.createdAt).toLocaleString()}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bm-composer">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder="Type a message…"
              />
              <button
                onClick={send}
                disabled={!input.trim()}
                className="btn"
              >
                Send
              </button>
            </div>
          </div>
        )}
      </main>

      {BuyerMessagesStyles()}
    </div>
  );
}

function BuyerMessagesStyles() {
  return (
    <style>{`
      .buyer-messages { min-height: 100vh; }
      .bm-shell { display: flex; flex-direction: column; min-height: 0; }
      .bm-thread { display: flex; flex-direction: column; border: 1px solid var(--border-soft); border-radius: 12px; min-height: 360px; max-height: 75vh; overflow: hidden; }
      .bm-messages { flex: 1; overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 8px; background: var(--surface-1); }
      .bm-composer { display: flex; gap: 8px; padding: 10px 12px; border-top: 1px solid var(--border-soft); background: var(--surface-1); position: sticky; bottom: 0; }
      .bm-composer textarea { flex: 1; resize: vertical; min-height: 44px; max-height: 140px; padding: 10px; border-radius: 10px; border: 1px solid var(--border-soft); overflow-y: auto; }
      .pill { background: var(--primary); color: #fff; font-size: 11px; padding: 0 6px; border-radius: 8px; font-weight: 700; }
      @media (max-width: 900px) { .bm-thread { max-height: 68vh; } }
    `}</style>
  );
}