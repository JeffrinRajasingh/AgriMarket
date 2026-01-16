// src/pages/FarmerProfile.jsx
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const API = process.env.REACT_APP_API_BASE || "http://localhost:5000";

export default function FarmerProfile() {
  const email =
    (localStorage.getItem("userEmail") || localStorage.getItem("email") || "").trim();

  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState(false);
  const [hasAllFields, setHasAllFields] = useState(false);

  // Load profile
  useEffect(() => {
    if (!email) return;
    (async () => {
      try {
        const res = await fetch(`${API}/profile/${encodeURIComponent(email)}`);
        const j = await res.json();
        if (j.success && j.profile) {
          setForm(
            j.profile || {
              email,
              fullName: "",
              phone: "",
              address: { line1: "", line2: "", city: "", state: "", pincode: "" },
              farmer: {
                farmName: "",
                farmLocation: "",
                certifications: [],
                upiId: "",
                bankAccountLast4: "",
                about: "",
              },
            }
          );
          setHasAllFields(!!j.hasAllFields);
          setEdit(!j.hasAllFields); // open form if incomplete
        } else {
          setForm({
            email,
            fullName: "",
            phone: "",
            address: { line1: "", line2: "", city: "", state: "", pincode: "" },
            farmer: {
              farmName: "",
              farmLocation: "",
              certifications: [],
              upiId: "",
              bankAccountLast4: "",
              about: "",
            },
          });
          setHasAllFields(false);
          setEdit(true);
        }
      } catch {
        setErr("Failed to load profile");
      } finally {
        setLoading(false);
      }
    })();
  }, [email]);

  const update = (path, val) => {
    setForm((p) => {
      const next = { ...p };
      const keys = path.split(".");
      let obj = next;
      for (let i = 0; i < keys.length - 1; i++) {
        obj[keys[i]] = obj[keys[i]] ?? {};
        obj = obj[keys[i]];
      }
      obj[keys[keys.length - 1]] = val;
      return next;
    });
  };

  // Save full normalized payload (ensures nested fields persist)
  const onSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const payload = {
        fullName: form.fullName || "",
        phone: form.phone || "",
        address: {
          line1: form.address?.line1 || "",
          line2: form.address?.line2 || "",
          city: form.address?.city || "",
          state: form.address?.state || "",
          pincode: form.address?.pincode || "",
        },
        farmer: {
          farmName: form.farmer?.farmName || "",
          farmLocation: form.farmer?.farmLocation || "",
          certifications: Array.isArray(form.farmer?.certifications)
            ? form.farmer.certifications
            : String(form.farmer?.certifications || "")
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
          upiId: form.farmer?.upiId || "",
          bankAccountLast4: (form.farmer?.bankAccountLast4 || "")
            .toString()
            .replace(/\D/g, "")
            .slice(0, 4),
          about: form.farmer?.about || "",
        },
      };

      const res = await fetch(`${API}/profile/${encodeURIComponent(email)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await res.json();
      if (!j.success) throw new Error(j.message || "Update failed");
      setForm(j.profile);
      setMsg("Profile updated successfully!");

      // recompute completeness locally for display mode
      const complete =
        !!j.profile.fullName &&
        !!j.profile.phone &&
        !!j.profile.address?.line1 &&
        !!j.profile.address?.city &&
        !!j.profile.address?.state &&
        !!j.profile.address?.pincode &&
        !!j.profile.farmer?.farmName &&
        !!j.profile.farmer?.farmLocation;
      setHasAllFields(complete);
      setEdit(false);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setSaving(false);
    }
  };

  if (!email) {
    return (
      <main className="container">
        <h2>Farmer Profile</h2>
        <p style={{ color: "#b00020" }}>No email found. Please log in.</p>
      </main>
    );
  }

  if (loading || !form) return <main className="container"><p>Loading…</p></main>;

  return (
    <main className="container" style={{ maxWidth: 760 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2>Farmer Profile</h2>
        <Link to="/farmer" className="btn" style={{ textDecoration: "none" }}>← Back to Dashboard</Link>
      </div>

      {msg && <div style={styles.msgSuccess}>{msg}</div>}
      {err && <div style={styles.msgError}>{err}</div>}

      {/* Read-only display when complete and not editing */}
      {!edit && hasAllFields && (
        <section style={styles.card}>
          <Row label="Email" value={form.email} />
          <Row label="Full Name" value={form.fullName} />
          <Row label="Phone" value={form.phone} />
          <Row
            label="Address"
            value={[
              form.address?.line1,
              form.address?.line2,
              form.address?.city,
              form.address?.state,
              form.address?.pincode,
            ].filter(Boolean).join(", ")}
          />
          <Row label="Farm Name" value={form.farmer?.farmName} />
          <Row label="Farm Location" value={form.farmer?.farmLocation} />
          <Row label="Certifications" value={(form.farmer?.certifications || []).join(", ")} />
          <Row label="UPI ID" value={form.farmer?.upiId} />
          <Row label="Bank Last 4" value={form.farmer?.bankAccountLast4} />
          <Row label="About" value={form.farmer?.about} />
          <div style={{ marginTop: 10 }}>
            <button className="btn" onClick={() => setEdit(true)}>Edit Profile</button>
          </div>
        </section>
      )}

      {/* Edit form (shown if incomplete or user clicked Edit) */}
      {(edit || !hasAllFields) && (
        <form onSubmit={onSave} style={styles.card}>
          <Field label="Email" value={form.email} readOnly />
          <Field label="Full Name" value={form.fullName} onChange={(v) => update("fullName", v)} />
          <Field label="Phone" value={form.phone} onChange={(v) => update("phone", v)} />

          <h4>Address</h4>
          {["line1", "line2", "city", "state", "pincode"].map((f) => (
            <Field
              key={f}
              label={f}
              value={form.address?.[f] || ""}
              onChange={(v) => update(`address.${f}`, v)}
            />
          ))}

          <h4>Farm Details</h4>
          <Field label="Farm Name" value={form.farmer?.farmName || ""} onChange={(v) => update("farmer.farmName", v)} />
          <Field label="Farm Location" value={form.farmer?.farmLocation || ""} onChange={(v) => update("farmer.farmLocation", v)} />
          <Field
            label="Certifications (comma-separated)"
            value={(form.farmer?.certifications || []).join(", ")}
            onChange={(v) =>
              update("farmer.certifications", v.split(",").map(s => s.trim()).filter(Boolean))
            }
          />
          <Field label="UPI ID" value={form.farmer?.upiId || ""} onChange={(v) => update("farmer.upiId", v)} />
          <Field
            label="Bank Last 4"
            value={form.farmer?.bankAccountLast4 || ""}
            onChange={(v) => update("farmer.bankAccountLast4", v.replace(/\D/g, "").slice(0, 4))}
          />
          <Field label="About" textarea value={form.farmer?.about || ""} onChange={(v) => update("farmer.about", v)} />

          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn" disabled={saving} type="submit">
              {saving ? "Saving…" : "Save Changes"}
            </button>
            {hasAllFields && (
              <button type="button" className="btn-secondary" onClick={() => setEdit(false)}>
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      <style>{`
        .btn { background:#16a34a;color:#fff;border:none;padding:10px 14px;border-radius:8px;cursor:pointer }
        .btn-secondary { background:#e5e7eb;border:none;padding:10px 14px;border-radius:8px;cursor:pointer }
      `}</style>
    </main>
  );
}

/* ---------------------------- small UI helpers --------------------------- */
function Field({ label, value, onChange, readOnly, textarea }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontSize: 13, color: "#4b5563", marginBottom: 4 }}>{label}</div>
      {readOnly ? (
        <div style={{ padding: "10px", background: "#f3f4f6", borderRadius: 6 }}>{value}</div>
      ) : textarea ? (
        <textarea
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={styles.input}
        />
      ) : (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={styles.input}
        />
      )}
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div style={{ marginBottom: 8 }}>
      <span style={{ color: "#6b7280" }}>{label}:</span>{" "}
      <span style={{ fontWeight: 600 }}>{value || "—"}</span>
    </div>
  );
}

// Dynamic theme detection (auto switches)
const isDark =
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-color-scheme: dark)").matches;

const styles = {
  card: {
    background: isDark ? "#0f172a" : "#ffffff",
    color: isDark ? "#e7ecf5" : "#111827",
    padding: 20,
    borderRadius: 12,
    boxShadow: isDark
      ? "0 8px 20px rgba(0,0,0,0.5)"
      : "0 2px 8px rgba(0,0,0,0.08)",
    border: isDark ? "1px solid rgba(255,255,255,0.15)" : "1px solid #e5e7eb",
    marginTop: 10,
    transition: "background-color 0.25s ease, color 0.25s ease",
  },

  input: {
    width: "100%",
    padding: "8px 10px",
    borderRadius: 6,
    border: isDark ? "1px solid rgba(255,255,255,0.18)" : "1px solid #d1d5db",
    background: isDark ? "#111827" : "#fff",
    color: isDark ? "#e7ecf5" : "#111827",
    transition: "background-color 0.25s ease, color 0.25s ease, border-color 0.25s ease",
  },

  msgSuccess: {
    color: isDark ? "#a7f3d0" : "#065f46",
    background: isDark
      ? "color-mix(in oklab, #10b981 25%, transparent)"
      : "#ecfdf5",
    padding: 8,
    borderRadius: 6,
    marginBottom: 8,
    border: isDark
      ? "1px solid color-mix(in oklab, #10b981 35%, transparent)"
      : "1px solid #a7f3d0",
  },

  msgError: {
    color: isDark ? "#ffb5c0" : "#b00020",
    background: isDark
      ? "color-mix(in oklab, #b00020 26%, transparent)"
      : "#fde7ea",
    padding: 8,
    borderRadius: 6,
    marginBottom: 8,
    border: isDark
      ? "1px solid color-mix(in oklab, #ff6b81 40%, transparent)"
      : "1px solid #f5c2c7",
  },
};
