// Curiosity's photos, from NASA's raw-image service (docs/plans/curiosity.md, "Photos"). It holds everything the rover
// sends: a small copy of each frame, stereo doubles, films of clouds, frames through science filters and of its own deck.
//
// Its color camera, Mastcam, often sends the camera's raw data, which looks gray. The small copy of the same photo is in
// color all the same, and says enough to judge the photo by (jpeg.ts).
import { solAt } from "../src/lib/mars";
import { squares, type Squares } from "./jpeg";
import { MOST, type Get, type RoverPhoto, type Source } from "./photos";

interface Raw {
  id: number; sol: number; imageid: string; instrument: string; is_thumbnail: boolean; https_url: string; image_credit: string;
  date_taken: string; subframe_rect: string | null; site: number | null; drive: number | null;
  extended: { mast_az?: string | null; mast_el?: string | null };
}
/** A frame, with the small copy to look at (and its shorter side, once it has been), and where the rover stood if that's known. */
interface Frame { x: Raw; copy: string; side?: number; site: number | null; drive: number | null; /** Its ID in parts, for the color cameras: up to the letter that says what kind of file it is. */ shot: string; kind: string }

const API = "https://mars.nasa.gov/api/v1/raw_image_items/?condition_1=msl:mission";
// A and B are its two computers, each with its own navigation and hazard cameras. ChemCam's (test spots through a tube) aren't here.
const CAMERAS: Record<string, string> = {
  MAST_LEFT: "Mastcam", MAST_RIGHT: "Mastcam", NAV_LEFT: "Navigation camera", NAV_RIGHT: "Navigation camera", MAHLI: "Hand lens camera", MARDI: "Landing camera",
  FHAZ_LEFT: "Front hazard camera", RHAZ_LEFT: "Rear hazard camera", FHAZ_RIGHT: "Front hazard camera", RHAZ_RIGHT: "Rear hazard camera",
};
const ORDER = Object.keys(CAMERAS);
const ASKED = ORDER.flatMap((c) => (/^(NAV|.HAZ)/.test(c) ? [`${c}_A`, `${c}_B`] : c)).join(",");
/** 200 entries each. A long sol has five. */
const PAGES = 6, PER = 200;
/** The landing is one film of 1,500 frames, each there five times over: this many places in it, and entries at each. */
const FILM = 20, STRIP = 20;
/** Its landing longitude and sol 0, as in src/mars/rovers.ts. */
const CLOCK = { lon: 137.41, landing: 49269 };

/** What the service answers, without any entry that isn't whole: one of those shouldn't cost the sol. */
async function ask(get: Get, seconds: number, rest: string): Promise<{ items: Raw[]; total: number }> {
  const { items, total } = await (await get(`${API}&${rest}`, seconds)).json() as { items: (Partial<Raw> | null)[]; total: number };
  const whole = items.flatMap((x) => {
    if (!x || ![x.imageid, x.https_url, x.date_taken, x.instrument].every((v) => typeof v === "string") || Number.isNaN(Date.parse(x.date_taken!))) return [];
    // Half its files are on another address of NASA's, which only sends on to this one.
    const https_url = x.https_url!.replace("//mars.jpl.nasa.gov/", "//mars.nasa.gov/");
    return https_url.startsWith("https://mars.nasa.gov/") ? [{ ...x, https_url, extended: x.extended ?? {} } as Raw] : [];
  });
  return { items: whole, total: Number(total) || 0 };
}
const page = (get: Get, sol: number, seconds: number, n: number, per = PER) =>
  ask(get, seconds, `order=date_taken+asc,id+asc&per_page=${per}&page=${n}&condition_2=${sol}:sol:in&condition_3=${ASKED}:instrument:in`);

const camera = (x: Raw) => x.instrument.replace(/_[AB]$/, "");
/** The camera on the mast or the arm that takes color; its IDs run sol, camera, sequence, number, kind. */
const PARTS = /^(\d{4}M[LRHD]\d+)([A-Z])\d+_/;
const parts = (x: Raw) => PARTS.exec(x.imageid);
/** The rover's time of day: "15:41". */
function at(x: Raw) {
  const m = Math.floor((((solAt(new Date(x.date_taken), CLOCK) % 1) + 1) % 1) * 1440);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
const tilt = (x: Raw) => parseFloat(x.extended.mast_el ?? "");

/** Worth a look: whole and large enough; and from the navigation camera by day, once its mast was up, and not of the sky. */
function usable(x: Raw) {
  if (x.is_thumbnail || !(camera(x) in CAMERAS)) return false;
  const kind = parts(x)?.[2];
  // D is one color through a science filter, S a map of distances. The landing film is listed twice, and NASA refuses one of them.
  if (kind) return "CER".includes(kind) && !x.imageid.startsWith("0000MD0000");
  const [, , w, h] = (x.subframe_rect ?? "").replace(/[()]/g, "").split(",").map(Number);
  if (!(w >= 1000 && h >= 380)) return false;
  return !x.instrument.startsWith("NAV") || (tilt(x) < 12 && at(x) > "06" && at(x) < "19");
}

/** Pairs each frame with its small copy, and finds where the rover stood for the cameras that don't say. */
function frames(items: Raw[]): Frame[] {
  const copies = new Map<string, string>(), places = items.filter((x) => x.site !== null).sort((a, b) => (a.date_taken < b.date_taken ? -1 : 1));
  for (const x of items) { const p = parts(x); if (x.is_thumbnail && p && p[2] !== "U") copies.set(p[1], x.https_url); }
  return items.filter(usable).flatMap((x) => {
    const p = parts(x);
    if (!p) return [{ x, copy: x.https_url.replace(/\.\w+$/, "-thm.jpg"), site: x.site, drive: x.drive, shot: x.imageid, kind: "" }];
    const copy = copies.get(p[1]);
    if (!copy) return [];
    // Between two frames from the same place, it was there too.
    const next = places.findIndex((q) => q.date_taken >= x.date_taken), a = places[next - 1], b = places[next];
    const here = a && b && a.site === b.site && a.drive === b.drive ? a : null;
    return [{ x, copy, site: here?.site ?? null, drive: here?.drive ?? null, shot: p[1], kind: p[2] }];
  });
}

/** 0: views, and what the hand lens saw. 1: the ground by the rover, its deck and its wheels. */
const near = ({ x }: Frame) => (/^(MAST|MAHLI)/.test(x.instrument) || (x.instrument.startsWith("NAV") && tilt(x) > -40) ? 0 : 1);
/** What makes two frames the same picture before looking: for the color cameras, the shot; else the direction, from either eye; for the hazard cameras, the hour. */
const same = (f: Frame) => f.kind ? f.shot : [f.x.instrument.slice(0, 3), f.x.site, f.x.drive, ...(f.x.instrument.startsWith("NAV") ? [Math.round(+(f.x.extended.mast_az ?? 0) / 3), Math.round(tilt(f.x) / 3)] : [at(f.x).slice(0, 2)])].join();
/** Finished color first, then the camera's raw data; the left eye of a pair before the right. */
const worth = (f: Frame) => (f.kind === "E" || f.kind === "R" ? 4 : f.kind === "C" ? 2 : 0) + (/LEFT/.test(f.x.instrument) ? 1 : 0);

/** Best mix first: the cameras in turn, and each one's sequences in turn. */
export function ranked(items: Raw[]): Frame[] {
  const shots = new Map<string, Frame>();
  for (const f of frames(items)) { const was = shots.get(same(f)); if (!was || worth(f) > worth(was)) shots.set(same(f), f); }
  const sets = new Map<string, { near: number; cam: string; gray: number; set: Frame[] }>();
  for (const f of shots.values()) {
    // The eye doesn't matter for the gray cameras; Mastcam's two are a wide and a long lens.
    const cam = f.kind ? camera(f.x) : camera(f.x).replace("RIGHT", "LEFT"), seq = f.kind ? f.shot.slice(6, 12) : f.x.imageid.slice(25, 34), key = [cam, seq, f.x.drive].join();
    const s = sets.get(key) ?? { near: near(f), cam, gray: f.kind === "E" || cam === "MAHLI" ? 0 : 1, set: [] };
    s.set.push(f); sets.set(key, s);
  }
  // Each set from its middle outwards in big steps, so what's kept of a panorama isn't one corner of it.
  const spread = [...sets.values()].map((s) => {
    s.set.sort((a, b) => (a.x.date_taken < b.x.date_taken ? -1 : 1));
    const n = s.set.length, step = [0.5, 0.17, 0.83, 0.33, 0.67, 0, 0.99].map((k) => s.set[Math.floor(k * n)]);
    return { ...s, set: [...new Set([...step, ...s.set])] };
  }).sort((a, b) => a.near - b.near || a.gray - b.gray || b.set.length - a.set.length);
  const out: Frame[] = [];
  for (const tier of [0, 1]) {
    const rows = ORDER.map((cam) => {
      const mine = spread.filter((s) => s.near === tier && s.cam === cam), row: Frame[] = [];
      for (let i = 0; mine.some((s) => i < s.set.length); i++) for (const s of mine) if (s.set[i]) row.push(s.set[i]);
      return cam === "MAHLI" ? row.slice(0, 6) : row; // the same few things over and over
    });
    for (let i = 0; rows.some((r) => i < r.length); i++) for (const r of rows) if (r[i]) out.push(r[i]);
  }
  return out;
}

const mean = (a: Float32Array) => a.reduce((s, v) => s + v, 0) / a.length;
const share = (a: Float32Array, is: (v: number, i: number) => boolean) => a.reduce((s, v, i) => s + +is(v, i), 0) / a.length;
/** Why a small copy isn't worth showing, or null. The limits are from some 800 of them, on 28 sols from 2 to 5117. */
export function fault(q: Squares | null, { x, kind }: Pick<Frame, "x" | "kind">): string | null {
  if (!q) return "unreadable";
  const film = x.sol === 0;
  if (kind && (Math.min(q.w, q.h) < 48 || Math.max(q.w, q.h) < 80)) return "small";
  const light = mean(q.y), blue = mean(q.cb), red = mean(q.cr);
  if (light < (film ? 50 : kind ? 35 : 42)) return "dark";
  // Mars, and the rover too, lose more blue than they gain red. A science filter leaves one color, or none.
  if (kind === "C" && x.instrument.startsWith("MAST") && (blue > -7 || blue < -0.35 * light || red < -4 || red > -0.95 * blue)) return "filter";
  // Squares that never came are black, and so is what Mastcam's filter wheel covers. The color cameras have black edges of their own.
  if (share(q.y, (v, i) => (kind ? q.busy[i] < 2 && v < 16 : q.busy[i] < 0.5 && v < 2) || (q.busy[i] < 0.5 && v > 252)) > (kind ? 0.12 : 0.03)) return "missing";
  if (share(q.busy, (v) => v > (film ? 1.5 : 3)) < 0.25 || (!kind && share(q.busy, (v) => v > 6) < 0.15)) return "empty"; // the gray ones have some noise
  return null;
}
/** How alike two copies are: 1 for the same picture, whatever the light. */
export function alike(a: Squares, b: Squares) {
  if (a.cols !== b.cols || a.rows !== b.rows) return 0;
  const ma = mean(a.y), mb = mean(b.y);
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.y.length; i++) { const u = a.y[i] - ma, v = b.y[i] - mb; ab += u * v; aa += u * u; bb += v * v; }
  return ab / Math.sqrt(aa * bb || 1);
}

/** Curiosity: NASA's raw-image service. */
export const curiosity: Source<Frame> = {
  async list(get, sol, seconds) {
    if (!sol) {
      const last = Math.ceil((await page(get, 0, seconds, 0, STRIP)).total / STRIP) - 1;
      const strips = await Promise.all(Array.from({ length: FILM }, (_, i) => page(get, 0, seconds, Math.round((last * (i + 0.5)) / FILM), STRIP).then((p) => frames(p.items).find((f) => f.kind === "E"), () => null)));
      // The rail shows the first three: from the middle, and from near both ends.
      const best = [0.5, 0.25, 0.9].map((k) => strips[Math.floor(k * FILM)]).concat(strips).filter((f, i, a) => a.indexOf(f) === i);
      return { best: best.filter((f) => !!f), asked: FILM + 1, whole: !strips.includes(null) };
    }
    const first = await page(get, sol, seconds, 0), n = Math.min(PAGES, Math.ceil(first.total / PER));
    const more = await Promise.all(Array.from({ length: Math.max(0, n - 1) }, (_, i) => page(get, sol, seconds, i + 1).catch(() => null)));
    return { best: ranked([first, ...more].flatMap((p) => p?.items ?? [])), asked: Math.max(1, n), whole: !more.includes(null) };
  },
  small: (f) => f.copy,
  sift(best, copies) {
    const kept: Squares[] = [];
    let brush = 0;
    return copies.map((jpeg, i) => {
      const q = jpeg && kept.length < MOST ? squares(jpeg) : null;
      if (!q || fault(q, best[i]) || kept.some((k) => alike(k, q) > 0.95)) return false;
      // It checks its cleaning brush from every side, always in a frame of this size: two will do.
      if (best[i].x.instrument === "MAST_RIGHT" && q.w === 96 && q.h === 96 && ++brush > 2) return false;
      best[i].side = Math.min(q.w, q.h);
      kept.push(q);
      return true;
    });
  },
  photo: ({ x, copy, site, drive, kind }): RoverPhoto => {
    const src = kind ? x.https_url : x.https_url.replace(/\.\w+$/, "-br.jpg");
    // R is made of several, sharp at different depths: its time is when the rover put it together, hours later.
    const made = kind === "R";
    return { id: String(x.id), camera: CAMERAS[camera(x)], at: made ? null : at(x), src, small: kind ? copy : src, credit: x.image_credit, site: made ? null : site, drive: made ? null : drive, ...(kind === "C" && x.instrument.startsWith("MAST") && { raw: true }) };
  },
  sharp: (f) => !f.kind || (f.side ?? 0) >= 96,
  time: ({ x }) => x.date_taken,
  /** Its last sols can be films of clouds and nothing else. */
  async newest(get) {
    const { items } = await ask(get, 600, "order=sol+desc&per_page=1&page=0"), last = items[0]?.sol;
    if (last === undefined) throw new Error("The service has no photos");
    return (await curiosity.nearest(get, last + 1, "before")) ?? last;
  },
  async nearest(get, sol, way) {
    // Small copies last, so they don't fill the answer. It was quiet for 60 sols in 2018, its longest.
    const range = way === "before" ? `condition_2=${Math.max(0, sol - 80)}:sol:gte&condition_3=${sol - 1}:sol:lte` : `condition_2=${sol + 1}:sol:gte&condition_3=${sol + 80}:sol:lte`;
    const { items } = await ask(get, 600, `order=sol+${way === "before" ? "desc" : "asc"},instrument_sort+asc,sample_type_sort+asc&per_page=${PER}&page=0&${range}&condition_4=${ASKED}:instrument:in`);
    return items.find(usable)?.sol ?? null;
  },
};
