// About page: just the cart count in the header.
import { cart } from "./shop.js";
const n = cart().reduce((a, x) => a + (x.qty || 0), 0);
document.querySelectorAll("[data-cart-count]").forEach((el) => { el.textContent = n; el.dataset.n = n; });
