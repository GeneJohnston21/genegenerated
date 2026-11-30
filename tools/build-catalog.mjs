// Builds the shop part of data/catalog.json from one file per piece in data/products/
// (the files the /admin page edits) and the price rule in data/pricing.json.
// Netlify runs this on every deploy before build-pages.mjs. Run it locally too:
//   node tools/build-catalog.mjs
// A piece with a problem (unknown category, no photo, no price) is left off the site with a
// warning in the deploy log, so one bad entry never takes the whole shop down.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));

const catalog = read("data/catalog.json");
const rule = read("data/pricing.json");
const dir = path.join(ROOT, "data/products");

// The price rule. The /admin preview shows the same math (admin/index.html, priceFor).
export function priceFor(p, r = rule) {
  const hours = Number(p.printHours) || 0;
  const addOn = Number(p.addOn) || 0;
  let base = 0;
  if (hours > 0) {
    const step = Number(r.roundUpTo) || 1;
    base = Math.max(Number(r.minimum) || 0, Math.ceil((hours * Number(r.hourlyRate)) / step) * step);
  }
  const dollars = base + addOn;
  return dollars > 0 ? Math.round(dollars * 100) : null;   // cents
}

const slug = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const deptOrder = catalog.shop.departments.map((d) => d.id);
const deptOf = {};
for (const d of catalog.shop.departments) for (const s of d.subs || []) deptOf[s.id] = d.id;

const items = [];
const warn = (id, msg) => console.warn(`[catalog] ${id}: ${msg} (left off the site)`);

for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
  const id = file.replace(/\.json$/, "");
  let p;
  try { p = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")); } catch (e) { warn(id, "file is not valid JSON"); continue; }
  const images = (p.images || []).filter(Boolean).map((src) => (src.startsWith("/") ? src : "/" + src));
  const price = priceFor(p);
  const item = {
    id, name: p.name, category: p.category, type: p.type || "", blurb: p.blurb || "",
    price, images, show: p.show !== false, available: p.available !== false,
    ship: p.ship === "large" ? "large" : "small", added: p.added || null,
  };
  if (p.askOnly) { item.askOnly = true; item.price = null; }
  if (p.details && p.details.length) item.details = p.details;
  if (p.optionLabel && p.optionChoices && p.optionChoices.length) {
    item.options = { label: p.optionLabel, choices: p.optionChoices.map((c) => ({ id: slug(c), label: c })) };
  }
  if (p.personalizeLabel) item.personalize = { label: p.personalizeLabel, max: Number(p.personalizeMax) || 14 };

  if (item.show) {
    if (!p.name) { warn(id, "no name"); item.show = false; }
    else if (!deptOf[item.category]) { warn(id, `unknown category "${item.category}"`); item.show = false; }
    else if (!images.length) { warn(id, "no photos"); item.show = false; }
    else if (!item.askOnly && !item.price) { warn(id, "no price: add print hours or an add-on amount"); item.show = false; }
    else {
      const missing = images.filter((src) => !fs.existsSync(path.join(ROOT, src)));
      if (missing.length) { warn(id, `photo not found: ${missing.join(", ")}`); item.show = false; }
    }
  }
  items.push(item);
}

// Departments in their set order; newest pieces first within a department.
items.sort((a, b) =>
  (deptOrder.indexOf(deptOf[a.category]) + 1 || 99) - (deptOrder.indexOf(deptOf[b.category]) + 1 || 99) ||
  String(b.added || "").localeCompare(String(a.added || "")) ||
  a.name.localeCompare(b.name));

catalog.shop.items = items;
catalog.shop._items = "Generated from data/products/*.json by tools/build-catalog.mjs. Edit pieces in /admin (or those files), not here.";
fs.writeFileSync(path.join(ROOT, "data/catalog.json"), JSON.stringify(catalog, null, 2) + "\n");
console.log(`catalog: ${items.filter((x) => x.show).length} pieces on the site, ${items.length} in total`);
