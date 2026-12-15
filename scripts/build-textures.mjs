// Builds the planet textures (docs/plans/planet-detail.md).
// 1. Downloads sources into .cache/texture-src (once).
// 2. Derives normal maps from elevation data (scripts/textures/derive.py).
// 3. Encodes KTX2 tiers into public/textures/<Body>/<map>-<size>.ktx2 and writes manifest.json.
// Outputs newer than their source are skipped, so reruns only redo what changed.
//
//   node scripts/build-textures.mjs [--only=Earth,Mars] [--max=8192] [--jobs=3] [--download-only] [--manifest-only]
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, ".cache/texture-src");
const OUT = path.join(ROOT, "public/textures");
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const ONLY = arg("only", "").split(",").filter(Boolean);
const MAX = +arg("max", 8192);
const JOBS = +arg("jobs", 3);

const SSS = "https://www.solarsystemscope.com/textures/download";
const BMNG = "https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base";
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const mm = (i) => String(i + 1).padStart(2, "0");

// Sources: key -> url. Solar System Scope's "8k" Jupiter, Saturn and Sun files are 4096 px,
// so those bodies top out at 4k: upscaling adds no detail. Credits live in src/views/LiveSky.tsx (About sheet).
const SOURCES = {
  ...Object.fromEntries(MONTHS.map((m, i) => [`bmng-${mm(i)}.jpg`, `${BMNG}/${m}/world.2004${mm(i)}.3x21600x10800.jpg`])),
  "blackmarble-2016.jpg": "https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_3km.jpg",
  "sss-earth-clouds.jpg": `${SSS}/8k_earth_clouds.jpg`,
  "sss-earth-normal.tif": `${SSS}/8k_earth_normal_map.tif`,
  "sss-earth-specular.tif": `${SSS}/8k_earth_specular_map.tif`,
  "sss-mars.jpg": `${SSS}/8k_mars.jpg`,
  "sss-mercury.jpg": `${SSS}/8k_mercury.jpg`,
  "sss-venus-atmosphere.jpg": `${SSS}/4k_venus_atmosphere.jpg`,
  "sss-jupiter.jpg": `${SSS}/8k_jupiter.jpg`,
  "sss-saturn.jpg": `${SSS}/8k_saturn.jpg`,
  "sss-saturn-ring.png": `${SSS}/8k_saturn_ring_alpha.png`,
  "sss-uranus.jpg": `${SSS}/2k_uranus.jpg`,
  "sss-neptune.jpg": `${SSS}/2k_neptune.jpg`,
  "sss-sun.jpg": `${SSS}/8k_sun.jpg`,
  "sss-stars.jpg": `${SSS}/8k_stars_milky_way.jpg`,
  "mola-megdr-16ppd.img": "https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/meg016/megt90n000eb.img",
  "mercury-dem-665m.tif": "https://planetarymaps.usgs.gov/mosaic/Mercury_Messenger_USGS_DEM_Global_665m_v2.tif",
};

// Derived inputs: file -> [derive.py mode, source key].
const DERIVED = {
  "mars-normal.png": ["mola", "mola-megdr-16ppd.img"],
  "mercury-normal.png": ["mercury", "mercury-dem-665m.tif"],
};

const T8 = [1024, 4096, 8192], T4 = [1024, 4096], T2 = [1024, 2048];
// kind: color = sRGB ETC1S; data = linear ETC1S; normal = linear UASTC.
const MAPS = [
  ...MONTHS.map((_, i) => ({ body: "Earth", map: `color-${mm(i)}`, src: `bmng-${mm(i)}.jpg`, tiers: T8, kind: "color" })),
  { body: "Earth", map: "night", src: "blackmarble-2016.jpg", tiers: T8, kind: "color" },
  { body: "Earth", map: "clouds", src: "sss-earth-clouds.jpg", tiers: T8, kind: "data" },
  { body: "Earth", map: "normal", src: "sss-earth-normal.tif", tiers: T4, kind: "normal" },
  { body: "Earth", map: "ocean", src: "sss-earth-specular.tif", tiers: T4, kind: "data" },
  { body: "Mars", map: "color", src: "sss-mars.jpg", tiers: T8, kind: "color" },
  { body: "Mars", map: "normal", src: "mars-normal.png", tiers: T4, kind: "normal" },
  { body: "Mercury", map: "color", src: "sss-mercury.jpg", tiers: T8, kind: "color" },
  { body: "Mercury", map: "normal", src: "mercury-normal.png", tiers: T4, kind: "normal" },
  { body: "Venus", map: "color", src: "sss-venus-atmosphere.jpg", tiers: T4, kind: "color" },
  { body: "Jupiter", map: "color", src: "sss-jupiter.jpg", tiers: T4, kind: "color" },
  { body: "Saturn", map: "color", src: "sss-saturn.jpg", tiers: T4, kind: "color" },
  { body: "Uranus", map: "color", src: "sss-uranus.jpg", tiers: T2, kind: "color" },
  { body: "Neptune", map: "color", src: "sss-neptune.jpg", tiers: T2, kind: "color" },
  { body: "Sun", map: "color", src: "sss-sun.jpg", tiers: T4, kind: "color" },
  // Stars: one 4k tier (many phones cap textures there). As KTX2 it takes 6 MB of GPU memory, not 45.
  { body: "Sky", map: "stars", src: "sss-stars.jpg", tiers: [4096], kind: "color" },
];

const run = (cmd, args, quiet = false) => new Promise((res, rej) => {
  const p = spawn(cmd, args, { stdio: ["ignore", quiet ? "ignore" : "inherit", quiet ? "ignore" : "inherit"] });
  p.on("close", (c) => (c === 0 ? res() : rej(new Error(`${cmd} ${args.join(" ")} exited ${c}`))));
});
const newer = (a, b) => fs.existsSync(a) && fs.statSync(a).mtimeMs > fs.statSync(b).mtimeMs;
async function pool(items, n, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: n }, async () => { while (queue.length) await fn(queue.shift()); }));
}

if (process.argv.includes("--manifest-only")) { writeManifest(); process.exit(0); }

const maps = MAPS.filter((m) => !ONLY.length || ONLY.includes(m.body));
const needed = new Set();
for (const m of maps) {
  if (DERIVED[m.src]) needed.add(DERIVED[m.src][1]); else needed.add(m.src);
}
if (maps.some((m) => m.body === "Saturn")) needed.add("sss-saturn-ring.png");

fs.mkdirSync(SRC, { recursive: true });
await pool([...needed], 4, async (key) => {
  const file = path.join(SRC, key);
  if (fs.existsSync(file)) return;
  console.log(`download ${key}`);
  await run("curl", ["-fsSL", "--retry", "3", "-o", `${file}.part`, SOURCES[key]]);
  fs.renameSync(`${file}.part`, file);
});
if (process.argv.includes("--download-only")) process.exit(0);

for (const [file, [mode, key]] of Object.entries(DERIVED)) {
  if (!needed.has(key)) continue;
  const out = path.join(SRC, file), src = path.join(SRC, key);
  if (newer(out, src)) continue;
  console.log(`derive ${file}`);
  await run("python3", [path.join(ROOT, "scripts/textures/derive.py"), mode, src, out]);
}

const failed = [];
// Smallest tiers first, so a usable set exists early.
const jobs = maps.flatMap((m) => m.tiers.filter((t) => t <= MAX).map((size) => ({ ...m, size })))
  .sort((a, b) => a.size - b.size);
await pool(jobs, JOBS, async (j) => {
  const src = path.join(SRC, j.src);
  const file = (size) => path.join(OUT, j.body, `${j.map}-${size}.ktx2`);
  // The WASM encoder runs out of memory on some detailed 8k maps (Mercury, Earth's clouds) at any
  // quality; those step down to 6144, which the runtime picks as the top tier.
  const sizes = j.size === 8192 ? [8192, 6144] : [j.size];
  if (sizes.some((s) => newer(file(s), src))) return;
  fs.mkdirSync(path.join(OUT, j.body), { recursive: true });
  const t = Date.now();
  for (const size of sizes) {
    const out = file(size);
    for (const q of [230, 190, 150]) {
      try {
        await run("node", [path.join(ROOT, "scripts/textures/encode.mjs"), src, `${out}.part`, String(size), j.kind, String(q)], true);
        fs.renameSync(`${out}.part`, out);
        console.log(`encoded ${j.body}/${j.map}-${size} ${(fs.statSync(out).size / 1e6).toFixed(2)} MB ${((Date.now() - t) / 1000).toFixed(0)} s`);
        return;
      } catch { console.log(`retry ${j.body}/${j.map}-${size} below quality ${q}`); }
    }
    fs.rmSync(`${out}.part`, { force: true }); // this size failed at every quality
  }
  failed.push(`${j.body}/${j.map}-${j.size}`);
});

// Saturn's ring is a radial profile, and the shaders only sample its middle row (v = 0.5), so ship
// those rows as a 4096 x 4 PNG with alpha (the full 8192 x 500 source would take 22 MB of GPU memory).
const ring = path.join(SRC, "sss-saturn-ring.png"), ringOut = path.join(OUT, "Saturn/ring.png");
if (fs.existsSync(ring) && !newer(ringOut, ring)) {
  const { default: sharp } = await import("sharp");
  fs.mkdirSync(path.dirname(ringOut), { recursive: true });
  const { width, height } = await sharp(ring).metadata();
  await sharp(ring).extract({ left: 0, top: Math.floor(height / 2) - 2, width, height: 4 })
    .resize(4096, 4, { fit: "fill", kernel: "lanczos3" }).png().toFile(ringOut);
}

writeManifest();
if (failed.length) { console.error(`failed: ${failed.join(", ")}`); process.exitCode = 1; }

/** Manifest: which tiers exist for each map. */
function writeManifest() {
const manifest = {};
for (const body of fs.readdirSync(OUT)) {
  const dir = path.join(OUT, body);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) {
    const m = /^(.+)-(\d+)\.ktx2$/.exec(f);
    if (!m) continue;
    (manifest[`${body}/${m[1]}`] ??= []).push(+m[2]);
  }
}
for (const k in manifest) manifest[k].sort((a, b) => a - b);
fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify(manifest, null, 1));
console.log(`manifest: ${Object.keys(manifest).length} maps`);
}
