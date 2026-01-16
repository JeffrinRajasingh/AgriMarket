import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import ThemeToggle from "./ThemeToggle"; // <-- fixed import

export default function Header() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  useEffect(() => { setOpen(false); }, [location.pathname]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const linkCls = ({ isActive }) => (isActive ? "active" : "");

  return (
    <header role="banner">
      <div className="container">
        <nav aria-label="Primary">
          <Link to="/" className="logo" aria-label="AgriMarket Home">
            AgriMarket
          </Link>

          <ul className="nav-links" role="menubar" aria-label="Primary navigation">
            <li role="none">
              <NavLink role="menuitem" to="/" className={linkCls}>Home</NavLink>
            </li>
            {/* Marketplace removed */}
            <li role="none">
              <NavLink role="menuitem" to="/about" className={linkCls}>About</NavLink>
            </li>
            <li role="none">
              <NavLink role="menuitem" to="/contact" className={linkCls}>Contact</NavLink>
            </li>
            <li role="none">
              <Link to="/login" className="btn btn-primary" role="menuitem">Login</Link>
            </li>
            <li role="none">
              <ThemeToggle compact />
            </li>
          </ul>

          <button
            type="button"
            className={`hamburger ${open ? "active" : ""}`}
            aria-label="Open menu"
            aria-expanded={open}
            aria-controls="mobile-drawer"
            onClick={() => setOpen((v) => !v)}
          >
            <span></span><span></span><span></span>
          </button>
        </nav>
      </div>

      <div id="mobile-drawer" className={`drawer ${open ? "open" : ""}`} aria-hidden={!open}>
        <button
          className="drawer-overlay"
          onClick={() => setOpen(false)}
          aria-label="Close menu overlay"
        />
        <aside className="drawer-panel" role="dialog" aria-modal="true" aria-label="Mobile navigation">
          <Link to="/" className="logo" style={{ display: "inline-block", marginBottom: 12 }}>
            AgriMarket
          </Link>

          <ThemeToggle />

          <nav aria-label="Mobile">
            <NavLink to="/" className={linkCls}>Home</NavLink>
            {/* Marketplace removed */}
            <NavLink to="/about" className={linkCls}>About</NavLink>
            <NavLink to="/contact" className={linkCls}>Contact</NavLink>
            <Link to="/login" className="btn btn-primary" style={{ marginTop: 8 }}>Login</Link>
          </nav>
        </aside>
      </div>
    </header>
  );
}
