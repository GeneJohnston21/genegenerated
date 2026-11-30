// Product page: photo switching, add to cart, cart count. The page itself is built from the
// catalog by tools/build-pages.mjs; here we re-check the live catalog before selling.
import { loadData, cart, addToCart } from "./shop.js";
import { initZoom } from "./zoom.js";

function updateCount() {
  const n = cart().reduce((a, x) => a + (x.qty || 0), 0);
  document.querySelectorAll("[data-cart-count]").forEach((el) => { el.textContent = n; el.dataset.n = n; });
}

async function main() {
  updateCount();
  window.addEventListener("cart:change", updateCount);
  const main = document.querySelector("[data-main]");
  const zoomBtn = document.querySelector("[data-main-zoom]");
  initZoom();
  document.querySelectorAll("[data-thumb]").forEach((b, i) => b.addEventListener("click", () => {
    main.src = b.dataset.thumb;
    if (zoomBtn) { zoomBtn.dataset.zoomIndex = i; zoomBtn.dataset.zoomSrc = b.dataset.thumb; }
    document.querySelectorAll("[data-thumb]").forEach((t) => t.setAttribute("aria-pressed", String(t === b)));
  }));

  const id = document.querySelector("[data-product]").dataset.product;
  const btn = document.querySelector("[data-add]");
  const status = document.querySelector("[data-add-status]");
  const { catalog } = await loadData();
  const item = catalog.shop.items.find((x) => x.id === id);
  if (btn && (!item || !item.show || !item.available || item.askOnly)) {
    btn.disabled = true; btn.textContent = "Sold out for now";
    return;
  }
  btn?.addEventListener("click", () => {
    const entry = { kind: "shop", id, qty: 1 };
    const opt = document.querySelector('input[name="option"]:checked');
    if (opt) entry.option = opt.value;
    const txt = document.getElementById("pp-text");
    if (txt) {
      if (!txt.value.trim()) { status.textContent = "Type the name you want on it first."; txt.focus(); return; }
      const check = globalThis.GGPricing.priceCart([{ ...entry, text: txt.value }], catalog, { items: [] });
      if (!check.ok) { status.textContent = check.errors[0].replace(/^Item 1: /, ""); txt.focus(); return; }
      entry.text = check.items[0].text;
    }
    addToCart(entry);
    const label = btn.textContent;
    btn.textContent = "Added ✓";
    setTimeout(() => (btn.textContent = label), 1600);
    status.innerHTML = `In your cart. <a href="/design.html#cart">View cart and check out</a>`;
  });
}
main().catch((e) => console.error(e));
