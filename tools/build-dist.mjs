// Copies the finished site into dist/, the folder Netlify publishes. Repo-only files
// (build tools, functions source, node_modules, README, product source files) stay out.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "dist");
const SKIP = new Set(["dist", "node_modules", "tools", "netlify", ".git", ".gitignore", "README.md", "netlify.toml", "package.json", "package-lock.json", ".netlify"]);

fs.rmSync(OUT, { recursive: true, force: true });
for (const name of fs.readdirSync(ROOT)) {
  if (SKIP.has(name) || name.startsWith(".")) continue;
  fs.cpSync(path.join(ROOT, name), path.join(OUT, name), {
    recursive: true,
    filter: (src) => !src.includes(`${path.sep}data${path.sep}products`),
  });
}
console.log("dist: ready");
