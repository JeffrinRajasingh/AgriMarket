// ui-enhancements.js
(() => {
  const html = document.documentElement;

  // --- Theme toggle (respects system, persists manual choice) ---
  const preferred = localStorage.getItem("theme");
  if (preferred) html.setAttribute("data-theme", preferred);
  const themeBtn = document.getElementById("themeToggle");
  themeBtn?.addEventListener("click", () => {
    const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
    toast(`Switched to ${next} mode 🌗`, "success");
  });

  // --- 3D tilt on cards (feature/product/stat) ---
  const tiltables = document.querySelectorAll(".feature-card, .product-card, .stat-card");
  tiltables.forEach((el) => {
    el.classList.add("tilt");
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width - 0.5) * 12;  // deg
      const y = ((e.clientY - r.top) / r.height - 0.5) * -12; // deg
      el.style.transform = `perspective(900px) rotateX(${y}deg) rotateY(${x}deg) translateY(-2px)`;
    });
    el.addEventListener("pointerleave", () => {
      el.style.transform = "";
    });
  });

  // --- Magnetic ripple buttons ---
  const btns = document.querySelectorAll(".btn");
  btns.forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      b.style.setProperty("--mx", `${e.clientX - r.left}px`);
      b.style.setProperty("--my", `${e.clientY - r.top}px`);
      b.classList.add("is-hovering");
    });
    ["pointerleave","blur"].forEach(ev => b.addEventListener(ev, () => b.classList.remove("is-hovering")));
    b.addEventListener("click", (e) => {
      const ripple = document.createElement("span");
      ripple.style.position = "absolute";
      ripple.style.aspectRatio = "1";
      ripple.style.width = ripple.style.height = "10px";
      ripple.style.left = `calc(var(--mx) - 5px)`;
      ripple.style.top  = `calc(var(--my) - 5px)`;
      ripple.style.borderRadius = "999px";
      ripple.style.background = "rgba(255,255,255,.5)";
      ripple.style.pointerEvents = "none";
      ripple.style.transform = "scale(1)";
      ripple.style.transition = "transform 600ms var(--ease), opacity 600ms var(--ease)";
      b.appendChild(ripple);
      requestAnimationFrame(() => {
        ripple.style.transform = "scale(30)";
        ripple.style.opacity = "0";
      });
      setTimeout(() => ripple.remove(), 650);
    });
  });

  // --- Drawer / hamburger ---
  const ham = document.getElementById("hamburger");
  const drawer = document.getElementById("drawer");
  const overlay = drawer?.querySelector(".drawer-overlay");
  const toggleDrawer = (open) => {
    if (!drawer) return;
    drawer.classList.toggle("open", open ?? !drawer.classList.contains("open"));
    ham?.classList.toggle("active", drawer.classList.contains("open"));
  };
  ham?.addEventListener("click", () => toggleDrawer());
  overlay?.addEventListener("click", () => toggleDrawer(false));
  window.addEventListener("keydown", (e) => (e.key === "Escape") && toggleDrawer(false));

  // --- Toasts ---
  const stack = document.getElementById("toastStack") || (() => {
    const el = document.createElement("div");
    el.id = "toastStack";
    el.className = "toast-stack";
    document.body.appendChild(el);
    return el;
  })();

  window.toast = (message, type = "success", title = "") => {
    const t = document.createElement("div");
    t.className = `toast ${type}`;
    t.innerHTML = `<div class="title">${title || (type === "success" ? "Success" : type === "error" ? "Error" : "Notice")}</div><div>${message}</div>`;
    stack.appendChild(t);
    setTimeout(() => { t.style.transform = "translateY(-6px)"; t.style.opacity = "0"; }, 2800);
    setTimeout(() => t.remove(), 3400);
  };

  // Example progressive polish on load
  window.addEventListener("load", () => {
    document.querySelectorAll(".progress[data-value]").forEach(bar => {
      const v = Math.max(0, Math.min(100, Number(bar.dataset.value) || 0));
      const fill = document.createElement("span");
      bar.appendChild(fill);
      requestAnimationFrame(() => { fill.style.width = v + "%"; fill.style.transition = "width 900ms var(--ease)"; });
    });
  });
})();
