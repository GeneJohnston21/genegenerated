// Tap-to-zoom photo viewer.
// Any <button data-zoom-src="..."> opens a full-screen viewer. Buttons sharing data-zoom-group
// page through together; a button with data-zoom-list='[{"src":..,"hi":..}]' and
// data-zoom-index pages through that list instead (the product page's main photo uses this).
// In the viewer: tap/click to zoom in where you tapped, tap again to zoom out; drag to look around;
// pinch to zoom on phones; swipe or arrow keys to move between photos; Esc or × to close.
// Uses data-zoom-hi (a 2000px copy) when the page has one, for sharper detail.

const MAX = 4, TAP_ZOOM = 2.5;

function build() {
  const d = document.createElement("dialog");
  d.className = "zoom";
  d.setAttribute("aria-label", "Photo viewer");
  d.innerHTML = `
    <div class="zoom-stage" data-stage><img alt="" draggable="false" data-img></div>
    <div class="zoom-bar">
      <span class="mono" data-count></span>
      <span class="mono zoom-tip" data-tip>Tap to zoom · drag to look around</span>
      <button type="button" class="zoom-btn" data-close aria-label="Close">×</button>
    </div>
    <button type="button" class="zoom-nav zoom-prev" data-prev aria-label="Previous photo">‹</button>
    <button type="button" class="zoom-nav zoom-next" data-next aria-label="Next photo">›</button>`;
  document.body.appendChild(d);
  return d;
}

export function initZoom(root = document) {
  const triggers = [...root.querySelectorAll("[data-zoom-src]")];
  if (!triggers.length) return;
  let dlg, img, stage, opener, list = [], idx = 0, scale = 1, x = 0, y = 0;
  const pointers = new Map();
  let start = null, pinch = null, moved = false;

  const apply = (animate) => {
    img.style.transition = animate ? "transform .25s ease" : "none";
    img.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    stage.classList.toggle("zoomed", scale > 1);
  };
  const clamp = () => {
    const r = stage.getBoundingClientRect();
    const w = img.offsetWidth * scale, h = img.offsetHeight * scale;
    const mx = Math.max(0, (w - r.width) / 2), my = Math.max(0, (h - r.height) / 2);
    x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y));
  };
  const reset = () => { scale = 1; x = 0; y = 0; apply(true); };
  const zoomAt = (s, cx, cy) => {
    const r = stage.getBoundingClientRect();
    const ox = cx - (r.left + r.width / 2), oy = cy - (r.top + r.height / 2);
    const k = s / scale;
    x = ox - (ox - x) * k; y = oy - (oy - y) * k; scale = s;
    clamp();
  };
  const show = (i) => {
    idx = (i + list.length) % list.length;
    const t = list[idx];
    img.src = t.hi || t.src;
    img.alt = t.alt || "";
    dlg.querySelector("[data-count]").textContent = list.length > 1 ? `${idx + 1} / ${list.length}` : "";
    dlg.querySelectorAll("[data-prev],[data-next]").forEach((b) => (b.hidden = list.length < 2));
    reset();
  };

  function open(trigger) {
    if (!dlg) {
      dlg = build(); img = dlg.querySelector("[data-img]"); stage = dlg.querySelector("[data-stage]");
      dlg.querySelector("[data-close]").addEventListener("click", () => dlg.close());
      dlg.querySelector("[data-prev]").addEventListener("click", () => show(idx - 1));
      dlg.querySelector("[data-next]").addEventListener("click", () => show(idx + 1));
      dlg.addEventListener("close", () => { document.documentElement.style.overflow = ""; opener?.focus(); });
      dlg.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") show(idx + 1);
        if (e.key === "ArrowLeft") show(idx - 1);
        if (e.key === "+" || e.key === "=") { const r = stage.getBoundingClientRect(); zoomAt(Math.min(MAX, scale * 1.5), r.left + r.width / 2, r.top + r.height / 2); apply(true); }
        if (e.key === "-") { scale > 1.5 ? (zoomAt(scale / 1.5, innerWidth / 2, innerHeight / 2), apply(true)) : reset(); }
      });

      stage.addEventListener("pointerdown", (e) => {
        stage.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        moved = false;
        if (pointers.size === 1) start = { px: e.clientX, py: e.clientY, x, y, t: Date.now() };
        if (pointers.size === 2) {
          const [a, b] = [...pointers.values()];
          pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: scale };
        }
      });
      stage.addEventListener("pointermove", (e) => {
        if (!pointers.has(e.pointerId)) return;
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.size === 2 && pinch) {
          const [a, b] = [...pointers.values()];
          const s = Math.min(MAX, Math.max(1, pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d));
          zoomAt(s, (a.x + b.x) / 2, (a.y + b.y) / 2); apply(false); moved = true;
        } else if (pointers.size === 1 && start) {
          const dx = e.clientX - start.px, dy = e.clientY - start.py;
          if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
          if (scale > 1) { x = start.x + dx; y = start.y + dy; clamp(); apply(false); }
        }
      });
      const up = (e) => {
        if (!pointers.has(e.pointerId)) return;
        pointers.delete(e.pointerId);
        if (pointers.size < 2) pinch = null;
        if (pointers.size === 0 && start) {
          const dx = e.clientX - start.px;
          if (!moved) {                       // a tap: zoom in where tapped, or back out
            if (scale > 1) reset(); else { zoomAt(TAP_ZOOM, e.clientX, e.clientY); apply(true); }
          } else if (scale === 1 && Math.abs(dx) > 60 && list.length > 1 && Date.now() - start.t < 600) {
            show(idx + (dx < 0 ? 1 : -1));   // a swipe while not zoomed
          }
          if (scale < 1.05 && scale !== 1) reset();
          start = null;
        }
      };
      stage.addEventListener("pointerup", up);
      stage.addEventListener("pointercancel", up);
      stage.addEventListener("wheel", (e) => {
        e.preventDefault();
        const s = Math.min(MAX, Math.max(1, scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
        if (s === 1) reset(); else { zoomAt(s, e.clientX, e.clientY); apply(false); }
      }, { passive: false });
    }
    opener = trigger;
    const item = (t) => ({ src: t.dataset.zoomSrc, hi: t.dataset.zoomHi, alt: t.dataset.zoomAlt });
    let at = 0;
    if (trigger.dataset.zoomList) {
      try { list = JSON.parse(trigger.dataset.zoomList); } catch { list = [item(trigger)]; }
      at = Number(trigger.dataset.zoomIndex) || 0;
    } else {
      const group = trigger.dataset.zoomGroup;
      const members = group ? triggers.filter((t) => t.dataset.zoomGroup === group) : [trigger];
      list = members.map(item); at = members.indexOf(trigger);
    }
    document.documentElement.style.overflow = "hidden";
    dlg.showModal();
    show(Math.max(0, at));
    setTimeout(() => dlg.querySelector("[data-tip]")?.classList.add("fade"), 2500);
  }

  triggers.forEach((t) => t.addEventListener("click", () => open(t)));
}
