// src/pages/Login.jsx
import { Link, useNavigate } from "react-router-dom";
import { useRef, useState } from "react";
import api from "../api";

export default function Login() {
  const nav = useNavigate();

  // keep your original fields
  const [form, setForm] = useState({ email: "", password: "", role: "" });

  const [msg, setMsg] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [capsOn, setCapsOn] = useState(false);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const roleRef = useRef(null);

  const goByRole = (role) => {
    const r = String(role || form.role || "").toLowerCase();
    if (r === "farmer") return nav("/farmer");
    if (r === "buyer") return nav("/buyer");
    return nav("/dashboard");
  };

  // UI-only guardrails (simple client validation)
  const validate = () => {
    const e = {};
    if (!form.email.trim()) e.email = "Email is required";
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim()))
      e.email = "Enter a valid email";

    if (!form.password) e.password = "Password is required";
    else if (form.password.length < 6)
      e.password = "Password must be at least 6 characters";

    if (!form.role) e.role = "Select your role";
    setErrors(e);
    return e;
  };

  const focusFirstInvalid = (e) => {
    if (e.email) emailRef.current?.focus();
    else if (e.password) passwordRef.current?.focus();
    else if (e.role) roleRef.current?.focus();
  };

  const onSubmit = async (evt) => {
    evt.preventDefault();
    setMsg("");
    const v = validate();
    if (Object.keys(v).length) {
      focusFirstInvalid(v);
      return;
    }

    try {
      setLoading(true);
      const { data } = await api.post("/login", {
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      });

      if (data?.success) {
        // persist on success, keep your keys
        localStorage.setItem("userEmail", (data.email || form.email || "").trim());
        localStorage.setItem("userRole", String(data.role || form.role).toLowerCase());
        goByRole(data.role || form.role);
      } else {
        setMsg(data?.message || "Invalid credentials");
      }
    } catch (err) {
      console.error("Login error:", err);
      setMsg("Server error. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container" style={{ padding: "32px 0" }}>
      <div className="auth-box login-card" style={{ padding: 28 }}>
        {/* Card header with tiny badge */}
        <div style={{ textAlign: "center", marginBottom: 16 }}>
          <div
            aria-hidden
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 56,
              height: 56,
              borderRadius: 14,
              marginBottom: 10,
              background:
                "linear-gradient(180deg, rgba(76,175,80,.12), rgba(76,175,80,.06))",
              boxShadow: "0 8px 24px rgba(0,0,0,.08)",
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M7 10V8a5 5 0 1 1 10 0v2" stroke="currentColor" strokeWidth="1.8" />
              <rect x="5" y="10" width="14" height="10" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="12" cy="15" r="1.4" fill="currentColor" />
            </svg>
          </div>
          <h2 className="login-title" style={{ margin: 0 }}>Login</h2>
          <p style={{ margin: "6px 0 0", opacity: 0.8, fontSize: 14 }}>
            Sign in to continue
          </p>
        </div>

        {/* Global message */}
        {msg && (
          <div
            role="status"
            aria-live="polite"
            className="login-alert"
            style={{
              marginBottom: 14,
              padding: "10px 12px",
              borderRadius: 12,
              border: "1px solid rgba(220, 38, 38, .28)",
              background: "rgba(220, 38, 38, .06)",
              color: "crimson",
              fontWeight: 600,
            }}
          >
            {msg}
          </div>
        )}

        <form onSubmit={onSubmit} noValidate>
          {/* Email */}
          <div className="form-group" style={{ marginBottom: 14 }}>
            <label>Email</label>
            <div className="input-wrap">
              <input
                ref={emailRef}
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                onFocus={() => setMsg("")}
                placeholder="Enter your email"
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? "email-err" : undefined}
                required
              />
              <span className="inleading" aria-hidden>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M4 7.5l8 5 8-5" stroke="currentColor" strokeWidth="1.8" />
                  <rect x="3" y="6" width="18" height="12" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              </span>
            </div>
            {errors.email ? (
              <div id="email-err" className="hint error"> {errors.email} </div>
            ) : (
              <div className="hint">Use your registered email.</div>
            )}
          </div>

          {/* Password */}
          <div className="form-group" style={{ marginBottom: 14 }}>
            <label>Password</label>
            <div className="input-wrap">
              <input
                ref={passwordRef}
                type={showPw ? "text" : "password"}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                onKeyUp={(e) => setCapsOn(e.getModifierState?.("CapsLock"))}
                onFocus={() => setMsg("")}
                placeholder="Enter your password"
                aria-invalid={!!errors.password}
                aria-describedby={errors.password ? "pw-err" : undefined}
                required
              />
              <span className="inleading" aria-hidden>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M7 10V8a5 5 0 1 1 10 0v2" stroke="currentColor" strokeWidth="1.8" />
                  <rect x="5" y="10" width="14" height="10" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              </span>

              {/* eye toggle inside field */}
              <button
                type="button"
                className="eye"
                aria-label={showPw ? "Hide password" : "Show password"}
                onClick={() => setShowPw((s) => !s)}
                title={showPw ? "Hide" : "Show"}
              >
                {showPw ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M3 3l18 18" stroke="currentColor" strokeWidth="1.8" />
                    <path d="M2.5 12S6.2 6.5 12 6.5 21.5 12 21.5 12 17.8 17.5 12 17.5 2.5 12 2.5 12Z" stroke="currentColor" strokeWidth="1.8"/>
                    <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.8" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M2.5 12S6.2 6.5 12 6.5 21.5 12 21.5 12 17.8 17.5 12 17.5 2.5 12 2.5 12Z" stroke="currentColor" strokeWidth="1.8"/>
                    <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.8" />
                  </svg>
                )}
              </button>
            </div>

            {errors.password && (
              <div id="pw-err" className="hint error">{errors.password}</div>
            )}
            {!errors.password && capsOn && (
              <div className="hint warn">Caps Lock is on</div>
            )}
          </div>

          {/* Role */}
          <div className="form-group" style={{ marginBottom: 16 }}>
            <label>Login as</label>
            <div className="select-wrap">
              <select
                ref={roleRef}
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                aria-invalid={!!errors.role}
                aria-describedby={errors.role ? "role-err" : undefined}
                required
              >
                <option value="">Select role</option>
                <option value="farmer">Farmer</option>
                <option value="buyer">Buyer</option>
              </select>
              <span className="chev" aria-hidden>
                <svg width="18" height="18" viewBox="0 0 24 24">
                  <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </span>
            </div>
            {errors.role && (
              <div id="role-err" className="hint error">{errors.role}</div>
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            className="btn btn-primary login-btn"
            disabled={loading}
            style={{ width: "100%" }}
          >
            {loading && (
              <span className="spin" aria-hidden />
            )}
            {loading ? "Signing in…" : "Login"}
          </button>
        </form>

        <div className="toggle-auth" style={{ marginTop: 16, textAlign: "center" }}>
          Don&apos;t have an account? <Link to="/signup">Signup here</Link>
        </div>
      </div>

      {/* theme-aware local UI styles */}
<style>{`
  /* ---------- Tokens & dark overrides (scoped to page) ---------- */
  :root {
    /* Brand */
    --primary: #2e7d32;
    --primary-strong: #4caf50;

    /* Surfaces & borders */
    --surface-1: #ffffff;
    --surface-2: #f9fafb;
    --border-soft: rgba(0,0,0,.12);

    /* Text */
    --text-primary: #111827;
    --text-secondary: #374151;
    --muted-foreground: #64748b;

    /* Accents / states */
    --accent-soft: #e8f5e9;
    --accent-press: #dcedc8;

    /* Shadows */
    --shadow-sm: 0 2px 10px rgba(0,0,0,.06);
    --shadow-md: 0 4px 20px rgba(0,0,0,.08), 0 18px 42px rgba(0,0,0,.12);
    --shadow-strong: 0 8px 24px rgba(76,175,80,.30);

    /* Focus ring (computed from brand) */
    --ring: 0 0 0 4px color-mix(in oklab, var(--primary) 18%, transparent);
  }
  :root[data-theme="dark"] {
    --surface-1: #0f172a;          /* slate-900-ish */
    --surface-2: #111827;          /* slate-800-ish */
    --border-soft: rgba(255,255,255,.14);

    --text-primary: #e6e8ee;
    --text-secondary: #a3a8b3;
    --muted-foreground: #9aa2b1;

    /* Subtle green tints for hover/active without bright flashes */
    --accent-soft: color-mix(in oklab, var(--primary-strong) 16%, transparent);
    --accent-press: color-mix(in oklab, var(--primary-strong) 26%, transparent);

    /* Dark-mode shadows stay gentle */
    --shadow-sm: 0 2px 10px rgba(0,0,0,.35);
    --shadow-md: 0 8px 28px rgba(0,0,0,.45);
    --shadow-strong: 0 10px 32px rgba(0,0,0,.50);
  }

  /* Smooth theme transitions */
  .login-card, .input-wrap input, .select-wrap select, .login-btn,
  .input-wrap .eye, .hint {
    transition:
      background-color .2s ease, color .2s ease, border-color .2s ease,
      box-shadow .25s ease, transform .18s ease, filter .18s ease;
  }

  .login-card{
    border-radius: 16px;
    background: var(--surface-1);
    border: 1px solid var(--border-soft);
    box-shadow: var(--shadow-sm);
    backdrop-filter: blur(6px) saturate(115%);
    max-width: 560px;
    margin-inline: auto;
  }
  .login-card:hover{
    transform: translateY(-2px);
    box-shadow: var(--shadow-md);
  }

  .login-title{
    font-weight: 900;
    letter-spacing: .2px;
    background: linear-gradient(90deg, var(--primary), var(--primary-strong));
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }

  .form-group label{
    display:block;
    margin-bottom:6px;
    font-weight:700;
    color: var(--text-secondary);
  }

  .input-wrap{ position:relative; }

  .input-wrap input{
    width:100%;
    height:46px;
    border-radius:12px;
    border:1px solid var(--border-soft);
    background: var(--surface-1);
    color: var(--text-primary);
    padding:10px 46px 10px 40px;
    font-size:15px;
  }

  .input-wrap input::placeholder{
    color: color-mix(in oklab, var(--muted-foreground) 70%, transparent);
  }

  .input-wrap input:hover{
    transform: translateY(-1px);
    border-color: color-mix(in oklab, var(--primary-strong) 30%, var(--border-soft));
  }

  .input-wrap input:focus{
    outline:none;
    border-color: var(--primary);
    box-shadow: var(--ring);
  }

  .input-wrap .inleading{
    position:absolute;
    left:12px;
    top:50%;
    transform:translateY(-50%);
    opacity:.75;
    color: var(--muted-foreground);
  }

  /* ---- Eye toggle ---- */
  .input-wrap .eye {
    position: absolute;
    right: 2px;
    top: 16%;
    transform: translateY(-50%);
    width: 38px;
    height: 38px;
    border-radius: 10px;
    border: 1px solid var(--border-soft);
    background: var(--surface-2);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .input-wrap .eye svg {
    width: 22px;
    height: 22px;
    color: var(--text-secondary);
  }

  .input-wrap .eye:hover {
    background: var(--accent-soft);
    box-shadow: 0 0 8px color-mix(in oklab, var(--primary-strong) 25%, transparent),
                inset 0 0 3px color-mix(in oklab, var(--primary-strong) 8%, transparent);
    transform: translateY(-50%) scale(1.06);
    border-color: color-mix(in oklab, var(--primary-strong) 30%, var(--border-soft));
    filter: brightness(1.03);
  }

  .input-wrap .eye:hover svg {
    color: var(--primary);
    transform: scale(1.08);
  }

  .input-wrap .eye:active {
    background: var(--accent-press);
    transform: translateY(-50%) scale(0.96);
    box-shadow: inset 0 0 2px rgba(0,0,0,.2);
  }

  /* ---- Select styling ---- */
  .select-wrap{ position:relative; }
  .select-wrap select{
    width:100%;
    height:46px;
    border-radius:12px;
    border:1px solid var(--border-soft);
    background: var(--surface-1);
    color: var(--text-primary);
    padding:10px 38px 10px 12px;
    appearance:none;
  }

  .select-wrap select:hover{
    transform: translateY(-1px);
    border-color: color-mix(in oklab, var(--primary-strong) 30%, var(--border-soft));
  }

  .select-wrap select:focus{
    outline:none;
    border-color: var(--primary);
    box-shadow: var(--ring);
  }

  .select-wrap .chev{
    position:absolute;
    right:10px;
    top:50%;
    transform:translateY(-50%);
    color: var(--muted-foreground);
  }

  /* ---- Login button ---- */
  .login-btn{
    position:relative;
    padding:14px;
    border-radius:12px;
    border:0;
    font-weight:800;
    letter-spacing:.2px;
    background: linear-gradient(180deg, var(--primary-strong), var(--primary));
    color: #fff;
    box-shadow: var(--shadow-strong);
  }

  .login-btn:hover{
    transform: translateY(-1px);
    filter: brightness(1.03);
  }

  .login-btn:active{
    transform: translateY(0);
    box-shadow: var(--shadow-sm);
  }

  .login-btn:disabled{
    opacity:.8;
    cursor:not-allowed;
  }

  /* ---- Spinner ---- */
  .spin{
    position:absolute;
    left:14px;
    top:50%;
    transform:translateY(-50%);
    width:18px;
    height:18px;
    border-radius:50%;
    border:2px solid rgba(255,255,255,.65);
    border-right-color:transparent;
    animation:login-spin 800ms linear infinite;
  }
  @keyframes login-spin { to { transform: translateY(-50%) rotate(360deg); } }

  /* ---- Helper texts ---- */
  .hint{
    margin-top:6px;
    font-size:12px;
    color: var(--muted-foreground);
  }
  .hint.error{ color: color-mix(in oklab, crimson 88%, var(--text-primary)); }
  .hint.warn{ color:#a16207; }
`}</style>

    </div>
  );
}
