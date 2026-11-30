// Builds one page per visible ready-made product (shop/<id>/index.html) and the sitemap, from
// data/catalog.json. Netlify runs this on every deploy (netlify.toml [build] command), so
// adding a product to the catalog adds its page. Run it locally too: node tools/build-pages.mjs
// No dependencies.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://genegenerated.com";
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "data/catalog.json"), "utf8"));
const index = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
// The site header and footer come from index.html, so product pages always match the homepage.
const cut = (open, close) => { const a = index.indexOf(open); return index.slice(a, index.indexOf(close, a) + close.length); };
const header = cut('<header class="site-header">', "</header>");
const footer = cut('<footer class="site-footer">', "</footer>");

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (c) => "$" + (c / 100).toFixed(c % 100 ? 2 : 0);

// A 2000px copy made by tools/build-images.mjs (name-zoom.jpg) is used in the zoom viewer when present.
const hiRes = (src) => { const z = src.replace(/\.(jpe?g|png|webp)$/i, "-zoom.jpg"); return fs.existsSync(path.join(ROOT, z)) ? z : undefined; };

const items = catalog.shop.items.filter((x) => x.show && x.images && x.images.length);
const where = {};
for (const d of catalog.shop.departments) for (const s of d.subs || []) where[s.id] = { dept: d, sub: s };

const DEFAULT_DETAILS = [
  "3D printed by Gene, in-house",
  "Every color is printed in, so there's no paint to chip",
  "Ships in about 5 business days, or free local pickup",
];

function page(x) {
  const w = where[x.category] || {};
  const url = `${SITE}/shop/${x.id}/`;
  const imgs = x.images;
  const related = items.filter((y) => y.id !== x.id && y.category === x.category).slice(0, 3);
  const more = related.length < 3 ? items.filter((y) => y.id !== x.id && !related.includes(y)).slice(0, 3 - related.length) : [];
  const ld = {
    "@context": "https://schema.org", "@type": "Product",
    name: x.name, description: x.blurb, sku: x.id,
    image: imgs.map((i) => SITE + i),
    brand: { "@type": "Brand", name: "Gene Generated" },
    category: [w.dept && w.dept.label, w.sub && w.sub.label, x.type].filter(Boolean).join(" > "),
    offers: x.askOnly ? undefined : {
      "@type": "Offer", url, priceCurrency: (catalog.currency || "usd").toUpperCase(),
      price: (x.price / 100).toFixed(2),
      availability: x.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };
  const priceText = (y) => (y.askOnly ? "Made to order" : money(y.price));
  const tag = [w.sub && w.sub.label, x.type].filter(Boolean).join(" · ");
  const card = (y) => `<a class="shop-card shop-link" href="/shop/${esc(y.id)}/"><div class="shop-img"><img src="${esc(y.images[0])}" alt="" loading="lazy" width="1000" height="1000"></div><div class="shop-body"><h3>${esc(y.name)}</h3><div class="shop-buy"><span class="price">${priceText(y)}</span></div></div></a>`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(x.name)} · Gene Generated</title>
  <meta name="description" content="${esc(x.blurb)}">
  <meta name="theme-color" content="#f6f5f1">
  <link rel="canonical" href="${url}">
  <link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
  <meta property="og:title" content="${esc(x.name)} · ${priceText(x)}">
  <meta property="og:description" content="${esc(x.blurb)}">
  <meta property="og:type" content="product">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE}${esc(imgs[0])}">
  ${x.askOnly ? "" : `<meta property="product:price:amount" content="${(x.price / 100).toFixed(2)}">
  <meta property="product:price:currency" content="USD">`}
  <link rel="stylesheet" href="/styles.css">
  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
  <script src="/assets/js/pricing.js" defer></script>
  <script type="module" src="/assets/js/product.js"></script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  ${header}

  <main id="main" class="wrap product-page" data-product="${esc(x.id)}">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/#shop">Collection</a>${w.dept ? ` › <a href="/?cat=${esc(w.dept.id)}#shop">${esc(w.dept.label)}</a>` : ""}${w.sub ? ` › <a href="/?cat=${esc(w.sub.id)}#shop">${esc(w.sub.label)}</a>` : ""}</nav>
    <div class="pp-grid">
      <div class="pp-gallery">
        <button type="button" class="pp-zoom" data-main-zoom data-zoom-src="${esc(imgs[0])}" data-zoom-index="0" data-zoom-list="${esc(JSON.stringify(imgs.map((src, i) => ({ src, hi: hiRes(src), alt: `${x.name}, photo ${i + 1}` }))))}" aria-label="Zoom in on the photo of ${esc(x.name)}">
          <img class="pp-main" src="${esc(imgs[0])}" alt="${esc(x.name)}" width="1000" height="1000" data-main>
          <span class="pp-zoom-hint mono" aria-hidden="true">Tap to zoom</span>
        </button>
        ${imgs.length > 1 ? `<div class="pp-thumbs">${imgs.map((src, i) => `<button type="button" data-thumb="${esc(src)}" aria-label="Photo ${i + 1} of ${imgs.length}" aria-pressed="${i === 0}"><img src="${esc(src)}" alt="" width="160" height="160" loading="lazy"></button>`).join("")}</div>` : ""}
      </div>
      <div class="pp-info">
        <p class="shop-cat">${esc(tag)}</p>
        <h1>${esc(x.name)}</h1>
        <p class="pp-price">${priceText(x)}</p>
        <p class="lede">${esc(x.blurb)}</p>
        <ul class="facts">${(x.details && x.details.length ? x.details : DEFAULT_DETAILS).map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
        <div class="pp-buy">
          ${x.askOnly ? `<p><a class="btn" href="/#contact">Ask Gene for a quote</a></p>`
          : !x.available ? `<p class="muted">Sold out for now. <a href="/#contact">Ask Gene</a> about the next batch.</p>`
          : `${x.options ? `<div class="field"><span class="label" id="opt-l">${esc(x.options.label)}</span><div class="pick" role="radiogroup" aria-labelledby="opt-l">${x.options.choices.map((c, i) => `<label><input type="radio" name="option" value="${esc(c.id)}"${i === 0 ? " checked" : ""}> ${esc(c.label)}</label>`).join("")}</div></div>` : ""}
          ${x.personalize ? `<div class="field"><label for="pp-text">${esc(x.personalize.label)}</label><input type="text" id="pp-text" maxlength="${x.personalize.max || 14}" autocomplete="off" autocapitalize="words" spellcheck="false" required><p class="help">Up to ${x.personalize.max || 14} letters.</p></div>` : ""}
          <button type="button" class="btn" data-add="${esc(x.id)}">Add to cart · ${money(x.price)}</button>`}
          <p class="help" data-add-status role="status" aria-live="polite"></p>
        </div>
      </div>
    </div>
    ${related.length + more.length ? `<section class="pp-related" aria-labelledby="rel-title"><h2 id="rel-title">${related.length ? "More like this" : "More from the shop"}</h2><div class="shop-grid">${related.concat(more).map(card).join("")}</div></section>` : ""}
  </main>

  ${footer}
</body>
</html>
`;
}

// Rebuild shop/ from scratch so retired products don't linger.
const out = path.join(ROOT, "shop");
fs.rmSync(out, { recursive: true, force: true });
for (const x of items) {
  fs.mkdirSync(path.join(out, x.id), { recursive: true });
  fs.writeFileSync(path.join(out, x.id, "index.html"), page(x));
}

// About page, from data/about.json (edited in /admin under Settings → About page).
const about = JSON.parse(fs.readFileSync(path.join(ROOT, "data/about.json"), "utf8"));
const para = (t) => String(t || "").split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)
  .map((x) => /^TODO\b/i.test(x) ? `<p><span class="todo">${esc(x)}</span></p>` : `<p>${esc(x)}</p>`).join("\n          ");
fs.writeFileSync(path.join(ROOT, "about.html"), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(about.title || "About")} · Gene Generated</title>
  <meta name="description" content="${esc(about.intro)}">
  <meta name="theme-color" content="#f6f5f1">
  <link rel="canonical" href="${SITE}/about.html">
  <link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
  <meta property="og:title" content="${esc(about.headline)}">
  <meta property="og:description" content="${esc(about.intro)}">
  ${about.photo ? `<meta property="og:image" content="${SITE}${esc(about.photo)}">` : ""}
  <link rel="stylesheet" href="/styles.css">
  <script type="module" src="/assets/js/about.js"></script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  ${header}

  <main id="main">
    <section class="about-hero">
      <div class="wrap">
        <p class="mono">${esc(about.title || "About")}</p>
        <h1 style="margin-top:14px">${esc(about.headline)}</h1>
        <p class="lede muted" style="margin-top:24px;max-width:52ch;font-size:1.1rem">${esc(about.intro)}</p>
      </div>
    </section>
    <section class="wrap about-grid">
      <figure class="about-figure">
        ${about.photo ? `<img src="${esc(about.photo)}" alt="${esc(about.photoCaption || "")}" width="1000" height="1000" loading="lazy">` : `<div class="ph">Photo coming soon</div>`}
        ${about.photoCaption ? `<figcaption>${esc(about.photoCaption)}</figcaption>` : ""}
      </figure>
      <div class="copy">
          ${para(about.story)}
      </div>
    </section>
    ${(about.principles || []).length ? `<section class="section band" aria-labelledby="how-title">
      <div class="wrap">
        <div class="section-head"><div><h2 id="how-title">How Gene works</h2></div></div>
        <ul class="principles">${about.principles.map((p) => `<li><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></li>`).join("")}</ul>
      </div>
    </section>` : ""}
    <section class="section band">
      <div class="wrap" style="display:flex;flex-wrap:wrap;gap:12px 32px;align-items:center;justify-content:space-between">
        <h2 style="max-width:20ch">Have an idea, a drawing or a photo?</h2>
        <div class="hero-actions" style="justify-content:flex-start"><a class="btn" href="/custom.html#quote">Start a commission →</a><a class="btn btn-line" href="/#shop">Shop the collection</a></div>
      </div>
    </section>
  </main>

  ${footer}
</body>
</html>
`);

const urls = ["/", "/about.html", "/custom.html", "/design.html"].concat(items.map((x) => `/shop/${x.id}/`));
fs.writeFileSync(path.join(ROOT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
console.log(`built ${items.length} product pages + sitemap (${urls.length} urls)`);
