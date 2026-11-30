// Prepares product photos uploaded through /admin: fixes phone rotation, makes them square
// (padding with the photo's own background color, so nothing gets cropped off), 1000 x 1000,
// and a light JPEG. Photos that are already 1000 x 1000 are left alone.
// Runs on every Netlify deploy before build-catalog.mjs; the fixed files exist only in that
// deploy, so the originals in the repo are never changed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SIZE = 1000;

let sharp;
try { sharp = (await import("sharp")).default; } catch {
  console.warn("[images] sharp isn't installed; photos are used as uploaded (run npm install)");
  process.exit(0);
}

const dir = path.join(ROOT, "data/products");
const wanted = new Set();
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  try { for (const src of JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).images || []) if (src) wanted.add(src.replace(/^\//, "")); } catch {}
}

let done = 0;
for (const rel of wanted) {
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) continue;
  try {
    const meta = await sharp(file).metadata();
    if (meta.width === SIZE && meta.height === SIZE && meta.format === "jpeg" && !(meta.orientation > 1)) continue;
    const img = sharp(file).rotate();                                   // apply phone EXIF rotation
    const { data } = await img.clone().resize(8, 8, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
    const ch = data.length / 64;                                        // corner pixel = backdrop color
    const bg = { r: data[0], g: data[1], b: data[2] };
    const out = await img.resize(SIZE, SIZE, { fit: "contain", background: bg }).flatten({ background: bg })
      .jpeg({ quality: 80, mozjpeg: true, progressive: true }).toBuffer();
    if (ch < 3) continue;
    // Keep the .jpg/.jpeg/.png name the product file points to; browsers read the JPEG either way.
    fs.writeFileSync(file, out);
    done++;
  } catch (e) { console.warn(`[images] couldn't prepare ${rel}: ${e.message}`); }
}
console.log(`images: prepared ${done} new photo(s), ${wanted.size} in use`);
