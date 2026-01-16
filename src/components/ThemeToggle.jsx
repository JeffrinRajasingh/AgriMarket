import { useEffect, useState } from "react";

const STORAGE_KEY = "theme"; // "light" | "dark" | "system"

function getSystemTheme() {
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyTheme(mode) {
  const root = document.documentElement;
  const resolved = mode === "system" ? getSystemTheme() : mode;
  if (resolved === "dark") root.setAttribute("data-theme", "dark");
  else root.removeAttribute("data-theme");
  // Optional: set meta theme-color for mobile address bars
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", resolved === "dark" ? "#0f172a" : "#ffffff");
}

export default function ThemeToggle({ compact = false }) {
  const [mode, setMode] = useState(() => localStorage.getItem(STORAGE_KEY) || "system");

  // Initial apply + react to OS changes if in system mode
  useEffect(() => {
    applyTheme(mode);
    localStorage.setItem(STORAGE_KEY, mode);

    if (mode !== "system") return;

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => applyTheme("system");
    mq.addEventListener?.("change", listener);
    return () => mq.removeEventListener?.("change", listener);
  }, [mode]);

  return (
    <div className="theme-switch">
      {/* Simple 3-way toggle */}
      <button
        type="button"
        className={`theme-btn ${mode === "light" ? "active" : ""}`}
        onClick={() => setMode("light")}
        aria-pressed={mode === "light"}
        title="Light mode"
      >
        ☀️
        {!compact && <span>Light</span>}
      </button>
      <button
        type="button"
        className={`theme-btn ${mode === "system" ? "active" : ""}`}
        onClick={() => setMode("system")}
        aria-pressed={mode === "system"}
        title="Follow system"
      >
        🖥️
        {!compact && <span>System</span>}
      </button>
      <button
        type="button"
        className={`theme-btn ${mode === "dark" ? "active" : ""}`}
        onClick={() => setMode("dark")}
        aria-pressed={mode === "dark"}
        title="Dark mode"
      >
        🌙
        {!compact && <span>Dark</span>}
      </button>

      <style>{`
        .theme-switch{
          display:inline-flex; gap:6px; padding:4px; border-radius:999px;
          background: var(--bg-primary); border:1px solid var(--neutral-200);
          box-shadow: var(--shadow-sm);
        }
        .theme-btn{
          display:inline-flex; align-items:center; gap:6px;
          padding:6px 10px; border-radius:999px; border:0; cursor:pointer;
          background: transparent; color: var(--text-secondary); font-weight:700;
          transition: transform .15s ease, background .2s ease, color .2s ease;
        }
        .theme-btn:hover{ transform: translateY(-1px); background: var(--neutral-100); }
        .theme-btn.active{
          color: var(--text-inverse);
          background: linear-gradient(135deg, var(--primary), var(--primary-dark));
          box-shadow: var(--shadow-primary);
        }
        .theme-btn span{ font-size:.9rem }
      `}</style>
    </div>
  );
}
