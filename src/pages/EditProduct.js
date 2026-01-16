// src/pages/EditProduct.jsx
import { useEffect, useState, useMemo } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";

const API = process.env.REACT_APP_API_BASE || "http://localhost:5000";

export default function EditProduct() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const id = params.get("id");

  const role = (localStorage.getItem("userRole") || "").toLowerCase();
  const email = (localStorage.getItem("userEmail") || "").trim();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  const [form, setForm] = useState({
    name: "",
    category: "",
    unit: "",
    pricePerUnit: 0,
    quantity: 0,
    description: "",
    isActive: true,
    imageUrl: "",
  });

  // Guard: must be logged in as farmer
  useEffect(() => {
    if (!email) { nav("/login", { replace: true }); return; }
    if (role && role !== "farmer") { nav("/buyer", { replace: true }); return; }
  }, [email, role, nav]);

  // Load product
  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setErr("");
        if (!id) throw new Error("Missing product id");
        const r = await fetch(`${API}/products/${id}`);
        const j = await r.json();
        if (!j.success) throw new Error(j.message || "Failed to fetch product");
        const p = j.product;
        setForm({
          name: p.name || "",
          category: p.category || "",
          unit: p.unit || "",
          pricePerUnit: p.pricePerUnit ?? 0,
          quantity: p.quantity ?? 0,
          description: p.description || "",
          isActive: !!p.isActive,
          imageUrl: p.imageUrl || "",
        });
      } catch (e) {
        setErr(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const canSave = useMemo(() => {
    return (
      form.name.trim() &&
      form.category.trim() &&
      form.unit.trim() &&
      Number(form.pricePerUnit) >= 0 &&
      Number(form.quantity) >= 0
    );
  }, [form]);

  const onChange = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const onSave = async () => {
    try {
      setSaving(true);
      setErr("");
      const res = await fetch(`${API}/products/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          category: form.category.trim(),
          unit: form.unit.trim(),
          pricePerUnit: Number(form.pricePerUnit),
          quantity: Number(form.quantity),
          description: form.description,
          isActive: !!form.isActive,
        }),
      });
      const j = await res.json();
      if (!j.success) throw new Error(j.message || "Update failed");
      // go back to list
      nav("/farmer-products", { replace: true });
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  // Optional: change/replace image (uses /products/:id/image endpoint below)
  const onImageChange = async (file) => {
    if (!file) return;
    try {
      setSaving(true);
      setErr("");
      const fd = new FormData();
      fd.append("image", file);
      const r = await fetch(`${API}/products/${id}/image`, {
        method: "POST",
        body: fd,
      });
      const j = await r.json();
      if (!j.success) throw new Error(j.message || "Image upload failed");
      setForm(f => ({ ...f, imageUrl: j.product.imageUrl || "" }));
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div style={{padding:16}}>Loading…</div>;

  return (
    <div className="ep-wrap">
      <header className="top">
        <div>
          <Link to="/farmer-products" className="back">← Back to My Listings</Link>
          <h1>Edit Product</h1>
          <p className="muted">Update details, inventory, and visibility.</p>
        </div>
        <div className="actions">
          <button className="btn-secondary" onClick={()=>nav("/farmer-products")}>Cancel</button>
          <button className="btn" disabled={!canSave || saving} onClick={onSave}>
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </header>

      {err && <div className="alert error">{err}</div>}

      <main className="grid">
        <section className="card">
          <h3 className="sec-title">Basics</h3>
          <div className="row">
            <label>Name</label>
            <input value={form.name} onChange={e=>onChange("name", e.target.value)} placeholder="e.g., Premium Tomatoes" />
          </div>
          <div className="row two">
            <div>
              <label>Category</label>
              <input value={form.category} onChange={e=>onChange("category", e.target.value)} placeholder="e.g., Vegetables" />
            </div>
            <div>
              <label>Unit</label>
              <input value={form.unit} onChange={e=>onChange("unit", e.target.value)} placeholder="e.g., Kg, Litre" />
            </div>
          </div>
          <div className="row two">
            <div>
              <label>Price per Unit</label>
              <input type="number" min="0" value={form.pricePerUnit} onChange={e=>onChange("pricePerUnit", e.target.value)} />
            </div>
            <div>
              <label>Quantity</label>
              <input type="number" min="0" value={form.quantity} onChange={e=>onChange("quantity", e.target.value)} />
            </div>
          </div>
          <div className="row">
            <label>Description</label>
            <textarea rows={4} value={form.description} onChange={e=>onChange("description", e.target.value)} placeholder="Short details buyers should know…" />
          </div>
          <div className="row inline">
            <input id="active" type="checkbox" checked={!!form.isActive} onChange={e=>onChange("isActive", e.target.checked)} />
            <label htmlFor="active">Active (visible to buyers)</label>
          </div>
        </section>

        <section className="card">
          <h3 className="sec-title">Image</h3>
          <div className="img-row">
            <div className="thumb">
              {form.imageUrl ? (
                <img src={API + form.imageUrl} alt="product" />
              ) : (
                <div className="ph">📦</div>
              )}
            </div>
            <div className="uploader">
              <label className="btn-secondary">
                Replace image
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={(e)=>onImageChange(e.target.files?.[0])}
                />
              </label>
              <p className="muted">JPG/PNG, under 5 MB recommended.</p>
            </div>
          </div>
        </section>
      </main>

      <style>{`
        .ep-wrap{ padding:16px; }
        .top{ display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:12px; }
        .back{ text-decoration:none; color:#0ea5e9; font-weight:700; }
        .back:hover{ text-decoration:underline; }
        .muted{ color:#6b7280; font-size:12px; }
        .btn{ background:#2f8d46; color:#fff; border:1px solid transparent; padding:8px 12px; border-radius:10px; font-weight:700; cursor:pointer; }
        .btn[disabled]{ opacity:.6; cursor:not-allowed; }
        .btn-secondary{ background:#f3f4f6; border:1px solid #e5e7eb; padding:8px 12px; border-radius:10px; cursor:pointer; }
        .alert.error{ color:#b00020; background:#fde7ea; border:1px solid #f5c2c7; padding:10px 12px; border-radius:8px; margin-bottom:12px; }
        .grid{ display:grid; grid-template-columns: 2fr 1fr; gap:14px; }
        @media (max-width: 980px){ .grid{ grid-template-columns: 1fr; } }
        .card{ background:#fff; border:1px solid #e5e7eb; border-radius:14px; padding:12px; box-shadow: 0 8px 22px rgba(16,24,40,.06); }
        .sec-title{ margin:0 0 10px; font-size:16px; font-weight:800; }
        .row{ display:flex; flex-direction:column; gap:6px; margin-bottom:10px; }
        .row.two{ display:grid; grid-template-columns:1fr 1fr; gap:12px; }
        .row.inline{ flex-direction:row; align-items:center; gap:8px; }
        input, textarea{
          border:1px solid #e5e7eb; border-radius:10px; padding:8px 10px;
        }
        .img-row{ display:flex; gap:12px; align-items:center; }
        .thumb{ width:140px; height:140px; border:1px solid #e5e7eb; border-radius:12px; background:#f3f4f6; display:grid; place-items:center; overflow:hidden; }
        .thumb img{ width:100%; height:100%; object-fit:cover; }
        .ph{ font-size:30px; color:#9ca3af; }
      `}</style>
    </div>
  );
}