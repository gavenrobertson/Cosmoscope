// A rover's photos for a sol, picked from what NASA has (docs/plans/mars-surface.md, "Choosing photos"). This file has what
// both rovers share, and Perseverance's feed; curiosity.ts has Curiosity's.
// The feed holds everything the rover sends: stereo doubles, test strips, dots of the Sun, frames cut off on the way.

/**
 * One photo. `at` is the rover's time of day; site and drive are NASA's numbers for where it stood, as on the route's
 * stops, or null where it doesn't say. src: Perseverance's come in sizes, and lack the ending that names one ("_320.jpg");
 * Curiosity's is whole, and small is a copy for the rail. at is null for one put together later, and raw marks one from a
 * color camera before its color is worked out, which looks gray.
 */
export interface RoverPhoto { id: string; camera: string; at: string | null; src: string; small?: string; raw?: true; credit: string; site: number | null; drive: number | null }
/**
 * photos: up to 24 of the sol's, in the order they were taken. lead: the three for the rail.
 * nearest: where there are none, the closest sol that has some.
 * whole: NASA answered for all of it. What's missing is asked for again soon.
 */
export interface SolPhotos { sol: number; photos: RoverPhoto[]; lead: number[]; nearest: number | null; whole: boolean }

interface Raw {
  sol: number; imageid: string; site: number | string; drive: number | string; credit: string; date_taken_mars: string;
  image_files: { full_res: string }; camera: { instrument: string }; extended: { dimension: string; mastAz: string; mastEl: string };
}

const FEED = "https://mars.nasa.gov/rss/api/?feed=raw_images&category=mars2020&feedtype=json&ver=1.2&extended=sample_type::full,";
const LATEST = "https://mars.nasa.gov/rss/api/?feed=raw_images&category=mars2020&feedtype=json&latest=true";
// The left one of each pair, and in the order the rail prefers them. SkyCam (sky), SuperCam and PIXL (test spots through a tube) aren't here.
const CAMERAS: Record<string, string> = {
  MCZ_LEFT: "Mastcam-Z", NAVCAM_LEFT: "Navigation camera", SHERLOC_WATSON: "WATSON camera", EDL_DDCAM: "Descent stage camera",
  EDL_RDCAM: "Landing camera", FRONT_HAZCAM_LEFT_A: "Front hazard camera", REAR_HAZCAM_LEFT: "Rear hazard camera",
};
const ORDER = Object.keys(CAMERAS);
export const MOST = 24;
/** Small pictures looked at for one request, and pages of the feed: with the odd search, under the 50 requests a free Worker may make. */
const LOOKS = 32, PAGES = 6;

export type Get = (url: string, seconds: number) => Promise<Response>;
/** What a rover's feed has to answer. A frame is whatever the feed says of one. */
export interface Source<F> {
  /** A sol's frames, those worth a look and best first; how many requests it took; and whether all of it came. */
  list(get: Get, sol: number, seconds: number): Promise<{ best: F[]; asked: number; whole: boolean }>;
  /** A small copy to look at, and which of the frames looked at show something new. Null: it didn't come. */
  small(x: F): string;
  sift(frames: F[], copies: (Uint8Array | null)[]): boolean[];
  photo(x: F): RoverPhoto;
  /** Whether its small copy is large enough for the rail, for one that has been looked at. */
  sharp(x: F): boolean;
  /** Sorts a sol's photos in the order they were taken. */
  time(x: F): string;
  /** The newest sol there are photos from. */
  newest(get: Get): Promise<number>;
  /** The next sol with photos worth a look, either way. */
  nearest(get: Get, sol: number, way: "before" | "after"): Promise<number | null>;
}

function feed(get: Get, from: number, to: number, seconds: number, { page = 0, order = "desc" } = {}) {
  const url = `${FEED}&num=100&page=${page}&order=sol+${order}&search=${ORDER.join("%7C")}&condition_2=${from}:sol:gte&condition_3=${to}:sol:lte`;
  return get(url, seconds).then((r) => r.json() as Promise<{ images: Raw[]; total_results: number | string }>);
}

/** The third letter of an ID is F for a color frame; Mastcam-Z has 0 there, for no filter. */
const inColor = (x: Raw) => x.imageid[2] === "F" || x.imageid.startsWith("ZL0");
const size = (x: Raw) => x.extended.dimension.replace(/[()]/g, "").split(",").map(Number);
/** The rover's time of day: "15:41". */
const at = (x: Raw) => x.date_taken_mars.slice(-12, -7);
/** The two cameras on the mast. */
const onMast = (x: Raw) => /^[ZN]L/.test(x.imageid);
/**
 * Whether a frame is worth a look: whole; not through one of the filters that are for the Sun and the rocks; and from
 * the mast, not before it was raised (no angle), nor at night, when all that shows is the camera's own noise.
 */
function usable(x: Raw) {
  const [w, h] = size(x);
  return x.camera.instrument in CAMERAS && Math.min(w, h) >= 600 && !/^ZL[1-7]/.test(x.imageid)
    && (!onMast(x) || (!Number.isNaN(parseFloat(x.extended.mastEl)) && at(x) > "05" && at(x) < "20"));
}

/** Views before close-ups: of the rover's own deck, of its color chart (a narrower frame), and WATSON's, at arm's length. */
const near = (x: Raw) => (x.imageid.startsWith("S") || (onMast(x) && (parseFloat(x.extended.mastEl) < -45 || size(x)[0] < 1280)) ? 1 : 0);
/** What makes two frames the same picture: from the mast, the direction; WATSON, the minute; a color sent apart, the hour; else, the exposure. */
const same = (x: Raw) => x.camera.instrument + (onMast(x) ? [x.site, x.drive, Math.round(+x.extended.mastAz), Math.round(+x.extended.mastEl)].join()
  : x.imageid.startsWith("S") ? at(x) : /^.L[RGBM]/.test(x.imageid) ? at(x).slice(0, 2) : x.imageid.split("_")[2]);

/** The usable frames, best mix first: camera by camera, and within one from its different sequences in turn. */
export function ranked(images: Raw[]): Raw[] {
  // Of the same picture, the color one: Mastcam-Z and WATSON send each in gray as well.
  const shots = new Map<string, Raw>();
  for (const x of images.filter(usable)) {
    const key = same(x), was = shots.get(key);
    const worth = (y: Raw) => (inColor(y) ? 2 : 0) + (y.imageid.includes("EBY_") ? 1 : 0);
    if (!was || worth(x) > worth(was)) shots.set(key, x);
  }
  const sets = new Map<string, Raw[]>();
  for (const x of shots.values()) {
    const [, , , , place] = x.imageid.split("_"), key = `${inColor(x) ? 0 : 1}${near(x)}${ORDER.indexOf(x.camera.instrument)}|${place.slice(8)}|${x.site}_${x.drive}`;
    const set = sets.get(key);
    if (set) set.push(x); else sets.set(key, [x]);
  }
  // Each set from its middle outwards in big steps, so what's kept of a panorama isn't one corner of it.
  const spread = [...sets].map(([key, set]) => {
    set.sort((a, b) => (a.date_taken_mars < b.date_taken_mars ? -1 : 1));
    // WATSON takes the same few things over and over.
    const n = set.length, step = [0.5, 0.17, 0.83, 0.33, 0.67, 0, 0.99].map((k) => set[Math.floor(k * n)]);
    return { key, set: [...new Set([...step, ...set])].slice(0, set[0].imageid.startsWith("S") ? 5 : 24) };
  }).sort((a, b) => (a.key < b.key ? -1 : 1));
  const out: Raw[] = [];
  // Color before gray and views before close-ups; then the cameras in turn, and each one's sets in turn.
  for (const tier of new Set(spread.map((s) => s.key.slice(0, 2)))) {
    const byCamera = new Map<string, Raw[]>();
    for (const cam of new Set(spread.filter((s) => s.key.startsWith(tier)).map((s) => s.key[2]))) {
      const mine = spread.filter((s) => s.key.startsWith(tier + cam)), row: Raw[] = [];
      for (let i = 0; mine.some((s) => i < s.set.length); i++) for (const s of mine) if (s.set[i]) row.push(s.set[i]);
      byCamera.set(cam, row);
    }
    for (let i = 0; [...byCamera.values()].some((r) => i < r.length); i++) for (const r of byCamera.values()) if (r[i]) out.push(r[i]);
  }
  return out;
}

/**
 * Whether a small picture shows something, from its JPEG bytes. A frame of sky or darkness packs into few bytes for its
 * size; and where part of one never arrived, or is burnt out, the same few bytes repeat, square after square.
 */
export function shows(jpeg: Uint8Array, x: Raw): boolean {
  const n = jpeg.length;
  let w = 0, h = 0, start = 0;
  for (let i = 2; i + 9 < n && jpeg[i] === 0xff; i += 2 + (jpeg[i + 2] << 8 | jpeg[i + 3])) {
    if (jpeg[i + 1] >= 0xc0 && jpeg[i + 1] <= 0xc2) { h = jpeg[i + 5] << 8 | jpeg[i + 6]; w = jpeg[i + 7] << 8 | jpeg[i + 8]; }
    if (jpeg[i + 1] === 0xda) { start = i + 2 + (jpeg[i + 2] << 8 | jpeg[i + 3]); break; }
  }
  if (!start || !w || !h) return false;
  // The Navcam's wide views of hills under a clear sky are light too, and worth keeping.
  if ((n - start) / (w * h) < (x.imageid.startsWith("NLF") ? 0.05 : 0.085)) return false;
  // Eight squares or more in a row, the same: a run of at least 48 bytes that repeats every few.
  let flat = 0;
  for (let i = start; i + 88 < n;) {
    let end = 0;
    for (let p = 2; p <= 40 && !end; p++) {
      let k = i + p;
      while (k < n && jpeg[k] === jpeg[k - p]) k++;
      if (k - i - p >= 48) end = k;
    }
    if (end) { flat += end - i; i = end; } else i += 24;
  }
  return flat < 0.025 * w * h / 4;
}

const photo = (x: Raw): RoverPhoto => ({
  id: x.imageid, camera: CAMERAS[x.camera.instrument], at: at(x),
  src: x.image_files.full_res.replace(/\.\w+$/, ""), credit: x.credit, site: Number(x.site), drive: Number(x.drive),
});

/** Perseverance: NASA's raw-image feed. */
export const perseverance: Source<Raw> = {
  async list(get, sol, seconds) {
    const first = await feed(get, sol, sol, seconds), pages = Math.min(PAGES, Math.ceil(Number(first.total_results) / 100));
    const more = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => feed(get, sol, sol, seconds, { page: i + 1 }).catch(() => null)));
    return { best: ranked([first, ...more].flatMap((p) => p?.images ?? [])), asked: pages, whole: !more.includes(null) };
  },
  small: (x) => `${photo(x).src}_320.jpg`,
  sift: (frames, copies) => frames.map((x, i) => copies[i] !== null && shows(copies[i], x)),
  photo,
  sharp: () => true,
  time: (x) => x.date_taken_mars,
  /** A small file, and quick. */
  newest: (get) => get(LATEST, 600).then((r) => r.json() as Promise<{ latest_sol: number }>).then((r) => r.latest_sol),
  /** The rover has never been quiet for 40 sols, and the feed is slow over more. */
  async nearest(get, sol, way) {
    const r = way === "before" ? await feed(get, Math.max(0, sol - 40), sol - 1, 600) : await feed(get, sol + 1, sol + 40, 600, { order: "asc" });
    return r.images.find(usable)?.sol ?? null;
  },
};

/** Runs a job over a list, a few at a time. */
async function each<T, R>(list: T[], job: (x: T) => Promise<R>, wide = 6): Promise<R[]> {
  const out: R[] = [];
  let i = 0;
  await Promise.all(Array.from({ length: wide }, async () => { while (i < list.length) { const k = i++; out[k] = await job(list[k]); } }));
  return out;
}

async function pick<F>(of: Source<F>, get: Get, sol: number, seconds: number, looks: number): Promise<{ found: SolPhotos; looked: number }> {
  const all = await of.list(get, sol, seconds), best = all.best.slice(0, looks);
  const copies = await each(best, (x) => get(of.small(x), 604800).then(async (r) => new Uint8Array(await r.arrayBuffer()), () => null));
  const good = of.sift(best, copies), chosen = best.filter((_, i) => good[i]).slice(0, MOST);
  // "No photos from this sol" has to be true: if what might have been one didn't come, it's a failure.
  if (!chosen.length && copies.includes(null)) throw new Error(`Sol ${sol}: its pictures didn't come`);
  // The rail's three: the first of each camera, then whatever comes next.
  const sharp = [...chosen.filter(of.sharp), ...chosen.filter((x) => !of.sharp(x))], camera = sharp.map((x) => of.photo(x).camera);
  const three = [...new Set([...sharp.filter((_, i) => camera.indexOf(camera[i]) === i), ...sharp])].slice(0, 3);
  chosen.sort((a, b) => (of.time(a) < of.time(b) ? -1 : 1));
  return { looked: best.length + all.asked, found: { sol, photos: chosen.map(of.photo), lead: three.map((x) => chosen.indexOf(x)), nearest: null, whole: all.whole && !copies.includes(null) } };
}

/**
 * The next sol that has photos to show, either way: what the feed calls a photo can be empty sky, so the best few are
 * looked at, for as many sols as there are requests left. After that it's the next one that may have some.
 */
async function showing<F>(of: Source<F>, get: Get, from: number, way: "before" | "after", now: number, left: number): Promise<number | null> {
  const few = 6;
  for (let sol = from; ;) {
    const next = await of.nearest(get, sol, way);
    left--;
    if (next === null || left < PAGES + few + 1) return next;
    const seen = await pick(of, get, next, keep(next, now), few).catch(() => null);
    if (!seen || seen.found.photos.length) return next;
    left -= seen.looked;
    sol = next;
  }
}

/** A sol's photos. Recent sols keep getting more for weeks, as the rover sends its backlog. */
export async function solPhotos<F>(of: Source<F>, get: Get, sol: number, now: number): Promise<SolPhotos> {
  const { found, looked } = await pick(of, get, sol, keep(sol, now), LOOKS);
  if (found.photos.length) return found;
  const newest = await of.newest(get);
  // What's left of the 50 requests, for each way.
  const ways = sol >= newest ? 1 : 2, left = Math.floor((48 - looked - 2) / ways), from = Math.min(sol, newest + 1);
  const [before, after] = await Promise.all([sol > 0 ? showing(of, get, from, "before", now, left) : null, ways > 1 ? showing(of, get, sol, "after", now, left) : null]);
  found.nearest = before === null || (after !== null && after - sol < sol - before) ? after : before;
  return found;
}
/** The newest photos there are: back from the newest sol to one with three to show. */
export async function newestPhotos<F>(of: Source<F>, get: Get): Promise<SolPhotos> {
  let sol: number | null = await of.newest(get), best: SolPhotos | null = null;
  // left: of the 50 requests, after the two for the newest sol. A sol takes its pages of the feed and a look at each picture.
  for (let i = 0, left = 46; i < 3 && sol !== null; i++) {
    // One or two photos are better than none, if the sols before them don't come.
    try {
      const { found, looked }: { found: SolPhotos; looked: number } = await pick(of, get, sol, 600, Math.min(LOOKS, left - PAGES));
      if (!best || found.photos.length > best.photos.length) best = found;
      left -= looked + 1;
      if (best.photos.length >= 3 || left - PAGES < 6) break;
      sol = await of.nearest(get, sol, "before");
    } catch (e) {
      if (!best?.photos.length) throw e;
      best.whole = false;
      break;
    }
  }
  if (!best) throw new Error("The feed has no photos");
  return best;
}
/** Seconds to keep a sol's photos: ten minutes for the last few, an hour for the weeks before, then a week. */
export const keep = (sol: number, now: number) => (sol > now - 3 ? 600 : sol > now - 60 ? 3600 : 604800);
