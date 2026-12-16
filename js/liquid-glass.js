// js/liquid-glass.js - Efek cahaya specular Liquid Glass iOS yang mengikuti kursor
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const GLASS_SELECTOR = ".panel-card, .auth-card, .stat-card, .card";
  let activeEl = null;
  let rafId = 0;
  let lastX = 0;
  let lastY = 0;

  function updateSpecular() {
    rafId = 0;
    if (!activeEl) return;
    const rect = activeEl.getBoundingClientRect();
    activeEl.style.setProperty("--mx", `${lastX - rect.left}px`);
    activeEl.style.setProperty("--my", `${lastY - rect.top}px`);
  }

  document.addEventListener("pointermove", (e) => {
    const target = e.target instanceof Element ? e.target.closest(GLASS_SELECTOR) : null;
    if (activeEl && activeEl !== target) {
      activeEl.removeAttribute("data-glass-hover");
    }
    activeEl = target;
    if (!activeEl) return;

    activeEl.setAttribute("data-glass-hover", "true");
    lastX = e.clientX;
    lastY = e.clientY;

    if (!rafId) {
      rafId = window.requestAnimationFrame(updateSpecular);
    }
  }, { passive: true });

  document.addEventListener("pointerleave", () => {
    if (activeEl) {
      activeEl.removeAttribute("data-glass-hover");
      activeEl = null;
    }
  });
})();
