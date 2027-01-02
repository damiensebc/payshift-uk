import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(__dirname, "..", "dist");

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f, out);
    else if (e.name.endsWith(".html")) out.push(f);
  }
  return out;
}

const errors = [];
const files = walk(DIST);
if (files.length < 50) errors.push(`Expected >= 50 HTML pages, got ${files.length}`);

for (const file of files) {
  const rel = path.relative(DIST, file);
  const html = fs.readFileSync(file, "utf8");
  if (!/<title>[^<]{10,}<\/title>/i.test(html)) errors.push(`${rel}: missing/short title`);
  if (!/<meta\s+name="description"\s+content="[^"]{30,}"/i.test(html)) errors.push(`${rel}: missing/short description`);
  const ld = [...html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
  if (!ld.length) errors.push(`${rel}: missing JSON-LD`);
  for (const m of ld) {
    try { JSON.parse(m[1]); } catch (e) { errors.push(`${rel}: bad JSON-LD ${e.message}`); }
  }
  for (const m of html.matchAll(/href="(\/[^"#?]*)"/gi)) {
    const clean = m[1].replace(/^\/+/, "");
    const c = clean === "" ? path.join(DIST, "index.html") : path.join(DIST, clean);
    if (!((fs.existsSync(c) && fs.statSync(c).isFile()) || fs.existsSync(path.join(c, "index.html")))) {
      errors.push(`${rel}: broken link ${m[1]}`);
    }
  }
}

const xml = fs.readFileSync(path.join(DIST, "sitemap.xml"), "utf8");
const locs = (xml.match(/<loc>/g) || []).length;
if (locs !== files.length) errors.push(`sitemap locs (${locs}) != html (${files.length})`);
for (const req of ["robots.txt", "llms.txt", "llms-full.txt", "_headers", "downloads/uk-employer-2027-deadlines.ics", "assets/styles.css", "assets/app.js", "assets/payrollEngine.mjs"]) {
  if (!fs.existsSync(path.join(DIST, req))) errors.push(`Missing dist/${req}`);
}

if (errors.length) {
  console.error(`FAIL (${errors.length}):`);
  errors.slice(0, 20).forEach((e) => console.error(" -", e));
  process.exit(1);
}
console.log(`PASS: Verified ${files.length} HTML pages, sitemap, robots, _headers, .ics, JSON-LD & links (0 errors).`);
