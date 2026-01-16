// src/pages/Signup.jsx
import { Link, useNavigate } from "react-router-dom";
import { useState, useRef, useMemo } from "react";
import api from "../api";

export default function Signup() {
  const nav = useNavigate();

  // Core fields
  const [role, setRole] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  // UI state
  const [msg, setMsg] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [agreed, setAgreed] = useState(false);

  const roleRef = useRef(null);
  const emailRef = useRef(null);
  const pwRef = useRef(null);
  const confirmRef = useRef(null);

  // Password checks (strength + requirements)
  const checks = useMemo(() => {
    const len = password.length >= 6;
    const num = /[0-9]/.test(password);
    const up  = /[A-Z]/.test(password);
    const sym = /[^A-Za-z0-9]/.test(password);
    const score = [len, num, up, sym].filter(Boolean).length; // 0..4
    return { len, num, up, sym, score };
  }, [password]);

  // ✔️ Derive "canSubmit" from current values, not from `errors`
  const canSubmit = useMemo(() => {
    const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());
    const passOk = password.length >= 6;
    const confirmOk = confirm.length >= 6 && confirm === password;
    return !!(role && emailOk && passOk && confirmOk && agreed && !loading);
  }, [role, email, password, confirm, agreed, loading]);

  const validate = () => {
    const e = {};
    if (!role) e.role = "Select your role";
    if (!email.trim()) e.email = "Email is required";
    else if (!/^\S+@\S+\.\S+$/.test(email.trim())) e.email = "Enter a valid email";
    if (!password) e.password = "Password is required";
    else if (password.length < 6) e.password = "At least 6 characters";
    if (!confirm) e.confirm = "Please confirm your password";
    else if (password !== confirm) e.confirm = "Passwords do not match";
    if (!agreed) e.agreed = "Accept the Terms to continue";
    setErrors(e);
    return e;
  };

  const focusFirstInvalid = (e) => {
    if (e.role) roleRef.current?.focus();
    else if (e.email) emailRef.current?.focus();
    else if (e.password) pwRef.current?.focus();
    else if (e.confirm) confirmRef.current?.focus();
  };

  const onSubmit = async (ev) => {
    ev.preventDefault();
    setMsg("");
    const v = validate();
    if (Object.keys(v).length) {
      focusFirstInvalid(v);
      return;
    }
    try {
      setLoading(true);
      const { data } = await api.post("/signup", { email, password, role });
      if (data?.success) {
        alert("Account created! Please log in.");
        nav("/login");
      } else {
        setMsg(data?.message || "Signup failed");
      }
    } catch (err) {
      console.error(err);
      setMsg("Server error. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="container auth-container" style={{ padding: "32px 0" }}>
      <div className="auth-box signup-card" style={{ padding: 28 }}>
        {/* Header */}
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
              background: "linear-gradient(180deg, rgba(76,175,80,.12), rgba(76,175,80,.06))",
              boxShadow: "0 8px 24px rgba(0,0,0,.08)",
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M12 12a5 5 0 1 0-5-5" stroke="currentColor" strokeWidth="1.8"/>
              <path d="M3 21a7 7 0 0 1 14 0" stroke="currentColor" strokeWidth="1.8"/>
            </svg>
          </div>
          <h2 className="signup-title" style={{ margin: 0 }}>Create your account</h2>
          <p style={{ margin: "6px 0 0", opacity: 0.8, fontSize: 14 }}>Join AgriMarket</p>
        </div>

        {/* Server message */}
        {msg && (
          <div
            role="status"
            aria-live="polite"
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
          {/* Role */}
          <div className="form-group" style={{ marginBottom: 14 }}>
            <label>I am a</label>
            <div className="select-wrap">
              <select
                ref={roleRef}
                value={role}
                onChange={(e) => {
                  setRole(e.target.value);
                  setErrors((p) => ({ ...p, role: undefined }));
                }}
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
            {errors.role && <div id="role-err" className="hint error">{errors.role}</div>}
          </div>

          {/* Email */}
          <div className="form-group" style={{ marginBottom: 14 }}>
            <label>Email</label>
            <div className="input-wrap">
              <input
                ref={emailRef}
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors((p) => ({ ...p, email: undefined }));
                }}
                onFocus={() => setMsg("")}
                placeholder="Enter your email"
                required
              />
              <span className="inleading" aria-hidden>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M4 7.5l8 5 8-5" stroke="currentColor" strokeWidth="1.8" />
                  <rect x="3" y="6" width="18" height="12" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              </span>
            </div>
            {errors.email && <div className="hint error">{errors.email}</div>}
          </div>

          {/* Password */}
          <div className="form-group" style={{ marginBottom: 10 }}>
            <label>Password</label>
            <div className="input-wrap">
              <input
                ref={pwRef}
                type={showPw ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrors((p) => ({ ...p, password: undefined, confirm: undefined })); // clear related errors
                }}
                onKeyUp={(e) => setCapsOn(e.getModifierState?.("CapsLock"))}
                onFocus={() => setMsg("")}
                placeholder="Enter your password"
                minLength={6}
                required
              />
              <span className="inleading" aria-hidden>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M7 10V8a5 5 0 1 1 10 0v2" stroke="currentColor" strokeWidth="1.8" />
                  <rect x="5" y="10" width="14" height="10" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              </span>
              <button
                type="button"
                className="eye"
                aria-label={showPw ? "Hide password" : "Show password"}
                onClick={() => setShowPw((s) => !s)}
                title={showPw ? "Hide" : "Show"}
              >
                {showPw ? (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <path d="M3 3l18 18" stroke="currentColor" strokeWidth="1.8" />
                    <path d="M2.5 12S6.2 6.5 12 6.5 21.5 12 21.5 12 17.8 17.5 12 17.5 2.5 12 2.5 12Z" stroke="currentColor" strokeWidth="1.8"/>
                    <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.8" />
                  </svg>
                ) : (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <path d="M2.5 12S6.2 6.5 12 6.5 21.5 12 21.5 12 17.8 17.5 12 17.5 2.5 12 2.5 12Z" stroke="currentColor" strokeWidth="1.8"/>
                    <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.8" />
                  </svg>
                )}
              </button>
            </div>
            {errors.password && <div className="hint error">{errors.password}</div>}

            {/* Requirements chips */}
            <div className="reqs">
              <span className={checks.len ? "ok" : ""}>6+ chars</span>
              <span className={checks.num ? "ok" : ""}>number</span>
              <span className={checks.up ? "ok" : ""}>uppercase</span>
              <span className={checks.sym ? "ok" : ""}>symbol</span>
            </div>

            {/* Strength bar */}
            <div className="progress" aria-hidden style={{ marginTop: 8 }}>
              <span style={{ width: `${(checks.score/4)*100}%` }} />
            </div>

            {/* Caps Lock hint */}
            {capsOn && (
              <div className="hint warn" style={{ marginTop: 6 }}>
                Caps Lock is on
              </div>
            )}
          </div>

          {/* Confirm password */}
          <div className="form-group" style={{ marginBottom: 12 }}>
            <label>Confirm password</label>
            <div className="input-wrap">
              <input
                ref={confirmRef}
                type={showConfirmPw ? "text" : "password"}
                value={confirm}
                onChange={(e) => {
                  setConfirm(e.target.value);
                  setErrors((p) => ({ ...p, confirm: undefined }));
                }}
                placeholder="Re-enter your password"
                minLength={6}
                required
              />
              <span className="inleading" aria-hidden>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M7 10V8a5 5 0 1 1 10 0v2" stroke="currentColor" strokeWidth="1.8" />
                  <rect x="5" y="10" width="14" height="10" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              </span>
              <button
                type="button"
                className="eye"
                aria-label={showConfirmPw ? "Hide password" : "Show password"}
                onClick={() => setShowConfirmPw((s) => !s)}
                title={showConfirmPw ? "Hide" : "Show"}
              >
                {showConfirmPw ? (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <path d="M3 3l18 18" stroke="currentColor" strokeWidth="1.8" />
                    <path d="M2.5 12S6.2 6.5 12 6.5 21.5 12 21.5 12 17.8 17.5 12 17.5 2.5 12 2.5 12Z" stroke="currentColor" strokeWidth="1.8"/>
                    <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.8" />
                  </svg>
                ) : (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <path d="M2.5 12S6.2 6.5 12 6.5 21.5 12 21.5 12 17.8 17.5 12 17.5 2.5 12 2.5 12Z" stroke="currentColor" strokeWidth="1.8"/>
                    <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.8" />
                  </svg>
                )}
              </button>
            </div>
            {/* Live guidance if mismatch */}
            {confirm && confirm !== password && (
              <div className="hint error">Passwords do not match</div>
            )}
          </div>

          {/* Terms & Conditions */}
          <div className="terms-row">
            <input
              id="agree"
              type="checkbox"
              checked={agreed}
              onChange={(e) => {
                setAgreed(e.target.checked);
                setErrors((p) => ({ ...p, agreed: undefined }));
              }}
              aria-invalid={!!errors.agreed}
            />
            <label htmlFor="agree">
              I agree to the <Link to="/terms">Terms</Link> and{" "}
              <Link to="/privacy">Privacy Policy</Link>.
              {errors.agreed && <div className="hint error">{errors.agreed}</div>}
            </label>
          </div>

          {/* Submit */}
          <button
            className="btn btn-primary signup-btn"
            type="submit"
            disabled={!canSubmit}
            style={{ width: "100%" }}
          >
            {loading && <span className="spin" aria-hidden />}
            {loading ? "Creating…" : "Create account"}
          </button>

          <div className="toggle-auth" style={{ marginTop: 16, textAlign: "center" }}>
            Already have an account? <Link to="/login">Login</Link>
          </div>
        </form>
      </div>

      {/* theme-aware styles for Signup */}
<style>{`
  /* ---------- Tokens & dark overrides ---------- */
  :root {
    --primary: #2e7d32;
    --primary-strong: #4caf50;

    --surface-1: #ffffff;
    --surface-2: #f9fafb;
    --border-soft: rgba(0,0,0,.12);

    --text-primary: #111827;
    --text-secondary: #374151;
    --muted-foreground: #667085;
    --muted-foreground-2: #64748b;

    --accent-soft: #e8f5e9;
    --accent-press: #dcedc8;

    --shadow-sm: 0 2px 10px rgba(0,0,0,.06);
    --shadow-md: 0 4px 20px rgba(0,0,0,.08), 0 18px 42px rgba(0,0,0,.12);
    --shadow-strong: 0 8px 24px rgba(76,175,80,.30);

    --ring: 0 0 0 4px color-mix(in oklab, var(--primary) 18%, transparent);
  }
  :root[data-theme="dark"] {
    --surface-1: #0f172a;
    --surface-2: #111827;
    --border-soft: rgba(255,255,255,.14);

    --text-primary: #e6e8ee;
    --text-secondary: #a3a8b3;
    --muted-foreground: #9aa2b1;
    --muted-foreground-2: #9aa2b1;

    --accent-soft: color-mix(in oklab, var(--primary-strong) 16%, transparent);
    --accent-press: color-mix(in oklab, var(--primary-strong) 26%, transparent);

    --shadow-sm: 0 2px 10px rgba(0,0,0,.35);
    --shadow-md: 0 8px 28px rgba(0,0,0,.45);
    --shadow-strong: 0 10px 32px rgba(0,0,0,.50);
  }

  /* Smooth theme transitions */
  .signup-card, .input-wrap input, .select-wrap select, .signup-btn,
  .input-wrap .eye, .reqs span, .terms-row {
    transition:
      background-color .2s ease, color .2s ease, border-color .2s ease,
      box-shadow .25s ease, transform .18s ease, filter .18s ease;
  }

  .signup-card{
    border-radius: 16px;
    background: var(--surface-1);
    border: 1px solid var(--border-soft);
    box-shadow: var(--shadow-sm);
    backdrop-filter: blur(6px) saturate(115%);
    max-width: 620px;
    margin-inline: auto;
  }

  .signup-title{
    font-weight: 900;
    letter-spacing: .2px;
    background: linear-gradient(90deg, var(--primary), var(--primary-strong));
    -webkit-background-clip: text; background-clip: text; color: transparent;
  }

  .form-group label{ display:block; margin-bottom:6px; font-weight:700; color: var(--text-secondary); }

  .input-wrap{ position:relative; }
  .input-wrap input{
    width:100%; height:46px; border-radius:12px; border:1px solid var(--border-soft);
    background: var(--surface-1); color: var(--text-primary);
    padding:10px 46px 10px 40px; font-size:15px;
  }
  .input-wrap input::placeholder{ color: color-mix(in oklab, var(--muted-foreground-2) 70%, transparent); }
  .input-wrap input:hover{ transform:translateY(-1px); border-color: color-mix(in oklab, var(--primary-strong) 30%, var(--border-soft)); }
  .input-wrap input:focus{ outline:none; border-color: var(--primary); box-shadow: var(--ring); }
  .input-wrap .inleading{ position:absolute; left:12px; top:50%; transform:translateY(-50%); opacity:.75; color: var(--muted-foreground-2); }

  .input-wrap .eye{
    position:absolute; right:2px; top:16%; transform:translateY(-50%);
    width:38px; height:38px; border-radius:10px; border:1px solid var(--border-soft);
    background: var(--surface-2);
    display:inline-flex; align-items:center; justify-content:center; cursor:pointer;
  }
  .input-wrap .eye svg{ width:22px; height:22px; color: var(--text-secondary); transition: transform .2s ease, color .25s ease; }
  .input-wrap .eye:hover{
    background: var(--accent-soft);
    box-shadow: 0 0 8px color-mix(in oklab, var(--primary-strong) 25%, transparent),
                inset 0 0 3px color-mix(in oklab, var(--primary-strong) 8%, transparent);
    transform: translateY(-50%) scale(1.06); filter: brightness(1.03);
    border-color: color-mix(in oklab, var(--primary-strong) 30%, var(--border-soft));
  }
  .input-wrap .eye:hover svg{ color: var(--primary); transform: scale(1.08); }
  .input-wrap .eye:active{ background: var(--accent-press); transform: translateY(-50%) scale(0.96); box-shadow: inset 0 0 2px rgba(0,0,0,.2); }

  .select-wrap{ position:relative; }
  .select-wrap select{
    width:100%; height:46px; border-radius:12px; border:1px solid var(--border-soft);
    background: var(--surface-1); color: var(--text-primary);
    padding:10px 38px 10px 12px; appearance:none;
  }
  .select-wrap select:hover{ transform:translateY(-1px); border-color: color-mix(in oklab, var(--primary-strong) 30%, var(--border-soft)); }
  .select-wrap select:focus{ outline:none; border-color: var(--primary); box-shadow: var(--ring); }
  .select-wrap .chev{ position:absolute; right:10px; top:50%; transform:translateY(-50%); color: var(--muted-foreground-2); }

  .reqs{ display:flex; gap:8px; flex-wrap:wrap; margin-top:8px; }
  .reqs span{
    padding:6px 8px; border-radius:999px; font-size:12px;
    color: var(--muted-foreground);
    border:1px dashed var(--border-soft);
    background: var(--surface-1);
  }
  .reqs span.ok{
    color:#0b3d15;
    border-color: color-mix(in oklab, var(--primary-strong) 40%, var(--border-soft));
    background: linear-gradient(180deg,
      color-mix(in oklab, #81c784 25%, transparent),
      color-mix(in oklab, #81c784 15%, transparent)
    );
  }
  :root[data-theme="dark"] .reqs span.ok{
    color: color-mix(in oklab, #e8ffe8 86%, #0b3d15);
  }

  .progress{ height:8px; border-radius:999px; background: color-mix(in oklab, var(--text-secondary) 12%, transparent); overflow:hidden; }
  .progress > span{ display:block; height:100%; width:0; background:linear-gradient(90deg,#e57373,#ffb74d,#81c784); transition:width .4s ease; }

  .terms-row{
    display:flex; align-items:center; gap:12px; margin:16px 0 20px; padding:12px;
    border-radius:12px; border:1px solid var(--border-soft); background: var(--surface-2);
  }
  .terms-row input[type="checkbox"]{ width:20px; height:20px; accent-color: var(--primary); flex:0 0 auto; margin:0; }
  .terms-row label{ flex:1; color: var(--text-secondary); line-height:1.45; cursor:pointer; }
  .terms-row a{ color: color-mix(in oklab, var(--primary) 80%, #186f3d); font-weight:700; text-decoration:underline; }
  @media (max-width:520px){
    .terms-row{ flex-direction:column; align-items:flex-start; }
    .terms-row input[type="checkbox"]{ margin-top:2px; }
  }

  .signup-btn{
    position:relative; padding:14px; border-radius:12px; border:0; font-weight:800; letter-spacing:.2px;
    background: linear-gradient(180deg, var(--primary-strong), var(--primary)); color:#fff;
    box-shadow: var(--shadow-strong);
  }
  .signup-btn:hover{ transform:translateY(-1px); box-shadow: var(--shadow-md); filter:brightness(1.03); }
  .signup-btn:disabled{ opacity:.8; cursor:not-allowed; }

  .spin{
    position:absolute; left:14px; top:50%; transform:translateY(-50%);
    width:18px; height:18px; border-radius:50%;
    border:2px solid rgba(255,255,255,.65); border-right-color:transparent;
    animation:signup-spin 800ms linear infinite;
  }
  @keyframes signup-spin{ to{ transform:translateY(-50%) rotate(360deg); } }
`}</style>

    </main>
  );
}
