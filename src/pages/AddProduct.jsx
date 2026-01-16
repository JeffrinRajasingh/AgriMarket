// src/pages/AddProduct.jsx
import { useCallback, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";

const CATEGORIES = ["Vegetables", "Fruits", "Grains", "Dairy", "Spices", "Pulses"];
const UNITS = ["kg", "dozen", "litre", "bunch", "pack"];

export default function AddProduct() {
  const nav = useNavigate();
  const email = (localStorage.getItem("userEmail") || "").trim();
  const [form, setForm] = useState({
    name: "",
    category: "",
    unit: "",
    pricePerUnit: "",
    quantity: "",
    description: "",
  });
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const dropRef = useRef(null);

  const canSubmit = useMemo(() => {
    return (
      !busy &&
      email &&
      form.name.trim() &&
      form.category.trim() &&
      form.unit.trim() &&
      Number(form.pricePerUnit) >= 0 &&
      String(form.pricePerUnit).length > 0 &&
      Number(form.quantity) >= 0 &&
      String(form.quantity).length > 0 &&
      image // required
    );
  }, [busy, email, form, image]);

  const pickFile = useCallback((file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file (PNG/JPG).");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError("Image is too large. Max 4 MB.");
      return;
    }
    setError("");
    setImage(file);
    setPreview(URL.createObjectURL(file));
  }, []);

  const onFileChange = (e) => pickFile(e.target.files?.[0]);

  const onDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const f = e.dataTransfer.files?.[0];
    pickFile(f);
    dropRef.current?.classList.remove("dragover");
  };

  const onDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropRef.current?.classList.add("dragover");
  };

  const onDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dropRef.current?.classList.remove("dragover");
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!canSubmit) {
      setError("Please fill all required fields.");
      return;
    }
    try {
      setBusy(true);
      const fd = new FormData();
      fd.append("email", email);
      fd.append("name", form.name.trim());
      fd.append("category", form.category.trim());
      fd.append("unit", form.unit.trim());
      fd.append("pricePerUnit", String(form.pricePerUnit));
      fd.append("quantity", String(form.quantity));
      fd.append("description", form.description.trim());
      if (image) fd.append("image", image);

      const { data } = await api.post("/products", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (data?.success) {
        nav("/farmer/my-products"); // ✅ fixed route
      } else {
        setError(data?.message || "Failed to add product");
      }
    } catch (err) {
      console.error(err);
      setError("Server error. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="ap-wrap">
      <header className="ap-head">
        <div>
          <h1>Add a New Product</h1>
          <p className="muted">List fresh produce with price, stock and a clear photo.</p>
        </div>
        <Link to="/farmer/my-products" className="btn ghost">← Back to My Products</Link>
      </header>

      <form className="ap-card" onSubmit={onSubmit} noValidate>
        {/* Left: details */}
        <section className="grid">
          <div className="field">
            <label>Name <span className="req">*</span></label>
            <input
              type="text"
              placeholder="e.g., Organic Tomatoes"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <small className="hint">Use a short, clear name buyers will search for.</small>
          </div>

          <div className="field">
            <label>Category <span className="req">*</span></label>
            <div className="combo">
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                required
              >
                <option value="">Select category</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input
                type="text"
                placeholder="or type custom"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label>Unit <span className="req">*</span></label>
            <div className="chips">
              {UNITS.map(u => (
                <button
                  key={u}
                  type="button"
                  className={`chip ${form.unit === u ? "selected" : ""}`}
                  onClick={() => setForm({ ...form, unit: u })}
                >{u}</button>
              ))}
            </div>
            <input
              className="mt8"
              type="text"
              placeholder="or enter unit (e.g., tray)"
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              required
            />
          </div>

          <div className="field">
            <label>Price per Unit (₹) <span className="req">*</span></label>
            <div className="input-affix">
              <span>₹</span>
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="40.00"
                value={form.pricePerUnit}
                onChange={(e) => setForm({ ...form, pricePerUnit: e.target.value })}
                required
              />
            </div>
            <small className="hint">Keep prices competitive and round to 0.50 or 1.00 for clarity.</small>
          </div>

          <div className="field">
            <label>Quantity Available <span className="req">*</span></label>
            <input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="100"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              required
            />
            <small className="hint">Set expected stock you can fulfill today.</small>
          </div>

          <div className="field span2">
            <label>Description</label>
            <textarea
              rows={4}
              placeholder="Tell buyers about your product (origin, quality, harvest date)..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </section>

        {/* Right: image upload */}
        <aside className="uploader">
          <label>Product Image <span className="req">*</span></label>
          <div
            ref={dropRef}
            className="drop"
            onDrop={onDrop}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            role="button"
            tabIndex={0}
          >
            {preview ? (
              <>
                <img src={preview} alt="Preview" className="preview" />
                <div className="actions">
                  <label className="btn sm">
                    Replace
                    <input type="file" accept="image/*" onChange={onFileChange} hidden />
                  </label>
                  <button
                    type="button"
                    className="btn sm ghost"
                    onClick={() => { setImage(null); setPreview(""); }}
                  >
                    Remove
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="drop-icon">🖼️</div>
                <p>Drag & drop an image here</p>
                <p className="muted">or</p>
                <label className="btn sm">
                  Browse…
                  <input type="file" accept="image/*" onChange={onFileChange} hidden />
                </label>
                <small className="hint">PNG/JPG up to 4 MB. Use bright, well-lit photos.</small>
              </>
            )}
          </div>
        </aside>

        {/* footer */}
        <div className="form-footer">
          {error && <div className="alert">{error}</div>}
          <div className="spacer" />
          <Link to="/farmer/my-products" className="btn ghost">Cancel</Link>
          <button type="submit" className="btn" disabled={!canSubmit}>
            {busy ? "Adding…" : "Add Product"}
          </button>
        </div>
      </form>

      <style>{`
  /* ================= Theme tokens (scoped) ================= */
  :root {
    --green: #2f8d46;
    --green-strong: #1f7337;

    --bg: #f6faf7;
    --card: #ffffff;
    --surface-2: #f3f4f6;

    --text-primary: #0f172a;
    --muted: #6b7280;

    --border: #e5e7eb;
    --border-strong: #cbd5e1;

    --focus-ring: 0 0 0 3px rgba(47,141,70,.12);
    --shadow-card: 0 8px 22px rgba(16,24,40,.06);
  }
  :root[data-theme="dark"] {
    --green: #4ccb79;
    --green-strong: #27a65b;

    --bg: #0b1220;
    --card: #0f172a;
    --surface-2: #111827;

    --text-primary: #e7ecf5;
    --muted: #aab3c2;

    --border: rgba(255,255,255,.14);
    --border-strong: rgba(255,255,255,.20);

    --focus-ring: 0 0 0 3px color-mix(in oklab, var(--green) 28%, transparent);
    --shadow-card: 0 14px 30px rgba(0,0,0,.5);
  }

  /* ================= Base ================= */
  .ap-wrap { padding: 16px; background: var(--bg); min-height: 100vh; }

  .ap-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; }
  .ap-head h1 { margin:0; font-size:22px; font-weight:800; color: var(--text-primary); }
  .muted { color: var(--muted); font-size: 12px; }

  .btn {
    background: var(--green); color:#fff; border:none; padding:10px 14px;
    border-radius:12px; font-weight:800; cursor:pointer; text-decoration:none;
    display:inline-flex; align-items:center; gap:8px;
    transition: transform .15s ease, filter .15s ease, box-shadow .2s ease;
  }
  .btn:hover { transform: translateY(-1px); filter: brightness(1.03); }
  .btn:disabled { opacity:.6; cursor:not-allowed; }
  .btn.sm { padding:8px 10px; border-radius:10px; font-weight:700; }

  .btn.ghost {
    background: var(--card); color: color-mix(in oklab, var(--green) 80%, #0ea5e9);
    border:1px solid var(--border); 
  }

  .ap-card {
    background: var(--card); border:1px solid var(--border);
    border-radius:16px; padding:16px; box-shadow: var(--shadow-card);
    transition: background-color .2s ease, border-color .2s ease, box-shadow .2s ease, color .2s ease;
  }

  .grid { display:grid; grid-template-columns: 1fr 1fr; gap:14px; }
  .span2 { grid-column: 1 / -1; }
  @media (max-width: 900px) { .grid { grid-template-columns: 1fr; } .uploader { margin-top:14px; } }

  .field { display:flex; flex-direction:column; gap:6px; }
  label { font-weight:700; font-size:13px; color: var(--text-primary); }
  .req { color:#ef4444; }

  input, select, textarea {
    border:1px solid var(--border); border-radius:10px; padding:10px 12px; font-size:14px; outline:none;
    background: var(--card); color: var(--text-primary);
    transition: border-color .2s ease, box-shadow .2s ease, background-color .2s ease, color .2s ease;
  }
  input:focus, select:focus, textarea:focus {
    border-color: color-mix(in oklab, var(--green) 35%, var(--border));
    box-shadow: var(--focus-ring);
  }

  .hint { color: var(--muted); font-size: 11px; }

  .chips { display:flex; gap:8px; flex-wrap:wrap; }
  .chip {
    border:1px solid var(--border); background: var(--card);
    border-radius:999px; padding:6px 10px; font-weight:700; cursor:pointer;
    color: var(--text-primary);
    transition: background-color .2s ease, border-color .2s ease, color .2s ease;
  }
  .chip.selected {
    background: color-mix(in oklab, #86efac 20%, transparent);
    border-color: color-mix(in oklab, #86efac 50%, var(--border));
    color:#065f46;
  }
  :root[data-theme="dark"] .chip.selected {
    color: color-mix(in oklab, #eafff4 90%, #065f46);
  }

  .mt8 { margin-top:8px; }

  .combo { display:grid; grid-template-columns: 1fr 1fr; gap:8px; }

  .input-affix {
    display:flex; align-items:center; border:1px solid var(--border);
    border-radius:10px; overflow:hidden; background: var(--card);
    transition: background-color .2s ease, border-color .2s ease;
  }
  .input-affix > span {
    padding:0 10px; background: var(--surface-2); border-right:1px solid var(--border); color: var(--muted);
  }
  .input-affix > input { border:0; flex:1; padding:10px 12px; background: transparent; color: var(--text-primary); }

  .uploader label { display:block; margin-bottom:6px; font-weight:700; color: var(--text-primary); }

  .drop {
    border:2px dashed var(--border-strong); border-radius:14px; padding:16px; text-align:center;
    background: color-mix(in oklab, var(--surface-2) 80%, transparent);
    transition: background-color .2s ease, border-color .2s ease;
  }
  .drop.dragover {
    background: color-mix(in oklab, #86efac 22%, var(--card));
    border-color:#86efac;
  }
  .drop-icon { font-size:40px; margin-bottom:6px; color: var(--muted); }

  .preview {
    width:100%; max-height:260px; object-fit:cover; border-radius:12px; border:1px solid var(--border);
    background: var(--card);
  }

  .actions { display:flex; justify-content:center; gap:10px; margin-top:10px; }

  .uploader { grid-column: 1 / -1; }

  .form-footer {
    display:flex; align-items:center; gap:10px; margin-top:16px;
    border-top:1px solid var(--border); padding-top:12px;
    position:sticky; bottom:0; background: var(--card);
    backdrop-filter: blur(6px) saturate(115%);
  }
  .spacer { flex:1; }

  .alert {
    color:#b00020; background: #fde7ea; border:1px solid #f5c2c7;
    padding:8px 10px; border-radius:10px;
  }
  :root[data-theme="dark"] .alert {
    color: #ffb5c0;
    background: color-mix(in oklab, #b00020 26%, transparent);
    border-color: color-mix(in oklab, #ff6b81 40%, transparent);
  }
`}</style>

    </main>
  );
}
