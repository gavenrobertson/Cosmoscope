// The rovers' routes from NASA's rover-map files, trimmed to what the Mars view draws (docs/plans/mars-surface.md, curiosity.md).
// The Worker answers /api/mars/route and /api/mars/curiosity/route with them, and scripts/build-route.mjs saves a copy
// before each publish, for when NASA is down.

const FILES = "https://mars.nasa.gov/mmgis-maps/";
/** NASA's name for the rover, and its ground's north-west corner and size, in metres on the sphere its maps are drawn on: ground.json, in public/mars. */
export interface Site { mission: string; east: number; north: number; radius: number; cols: number; rows: number; step: number }
export const SITES: Record<"perseverance" | "curiosity", Site & { files: string }> = {
  perseverance: { mission: "M20", files: "jezero", east: 4573663.250853, north: 1103693.140188, radius: 3396190, cols: 1100, rows: 900, step: 20 },
  curiosity: { mission: "MSL", files: "gale", east: 8133993.492786, north: -267981.075189, radius: 3396190, cols: 1000, rows: 1200, step: 20 },
};

type LonLat = [number, number, number?];
interface Stops { features: { properties: { sol: number; site: number; drive: number; dist_m: number; dist_total_m: number; dist_km: number }; geometry: { coordinates: [number, number, number] } }[] }
interface Drives { features: { properties: { sol?: number }; geometry: { type: "LineString"; coordinates: LonLat[] } | { type: "MultiLineString"; coordinates: LonLat[][] } }[] }
type P = [x: number, z: number];

/** The maps measure east along the equator; at the rover the ground is this much narrower. */
const squeeze = (m: Site) => Math.cos((m.north - (m.rows * m.step) / 2) / m.radius);
/** Metres east and south of the corner. */
const placeOn = (m: Site) => { const k = squeeze(m); return ([lon, lat]: readonly [number, number, number?]): P => [((lon * Math.PI) / 180 * m.radius - m.east) * k, m.north - (lat * Math.PI) / 180 * m.radius]; };
const round = (v: number) => Math.round(v * 10) / 10;

/** The points of a line that keep it within half a metre of where it was (Douglas and Peucker). */
function thin(p: P[]): P[] {
  const keep = new Set([0, p.length - 1]), todo: P[] = [[0, p.length - 1]];
  for (let t = todo.pop(); t; t = todo.pop()) {
    const [a, b] = t, dx = p[b][0] - p[a][0], dz = p[b][1] - p[a][1], n = dx * dx + dz * dz;
    let far = 0.25, at = 0;
    for (let i = a + 1; i < b; i++) {
      const x = p[i][0] - p[a][0], z = p[i][1] - p[a][1], k = n ? Math.min(1, Math.max(0, (x * dx + z * dz) / n)) : 0;
      const d = (x - k * dx) ** 2 + (z - k * dz) ** 2;
      if (d > far) { far = d; at = i; }
    }
    if (at) { keep.add(at); todo.push([a, at], [at, b]); }
  }
  return p.filter((_, i) => keep.has(i));
}

/**
 * Curiosity's drives don't say their sol, but each ends at a stop, which does. Two are drawn backwards, two are in each
 * other's place, and the first few run on past other stops, where they're cut.
 */
function dated(ways: P[][], stops: { at: P; sol: number }[]) {
  const far = (p: P, i: number) => Math.hypot(stops[i].at[0] - p[0], stops[i].at[1] - p[1]);
  /** The stop at a place: the next one there is, or one just passed. */
  const stopAt = (p: P, from: number) => {
    for (let i = from; i < Math.min(from + 40, stops.length); i++) if (far(p, i) < 1) return i;
    for (let i = from - 1; i > Math.max(from - 4, -1); i--) if (far(p, i) < 1) return i;
    return -1;
  };
  let next = 0;
  const placed = ways.map((way) => {
    let to = stopAt(way[way.length - 1], next);
    if (to >= 0 && to === next && next + 1 < stops.length && far(way[0], next + 1) < 1) { way = [...way].reverse(); to = next + 1; }
    if (to < 0) to = next;
    next = Math.max(next, to);
    return { way, to };
  }).sort((a, b) => a.to - b.to);
  let done = 0;
  return placed.flatMap(({ way, to }) => {
    const out: { way: P[]; sol: number }[] = [];
    let from = 0;
    for (let i = done; i < to; i++) {
      let at = -1;
      for (let k = from + 1, least = 1; k < way.length - 1; k++) { const d = far(way[k], i); if (d < least) { least = d; at = k; } }
      if (at > 0) { out.push({ way: way.slice(from, at + 1), sol: stops[i].sol }); from = at; }
    }
    done = Math.max(done, to);
    return [...out, { way: way.slice(from), sol: stops[to].sol }];
  });
}

/** Metres driven by each stop, as NASA counts them. */
function distances(s: Stops["features"], mission: string): number[] {
  if (mission === "M20") {
    // The running distance is 0 at a stop in the middle of a drive.
    let driven = 0;
    return s.map(({ properties: p }) => (driven = Math.max(driven, p.dist_total_m)));
  }
  // Curiosity's published distance is dist_km. It's 0 at a few stops, and at one it's 10 km too much: none is more than what comes after it.
  // One could be mistyped too low as well, or the newest too high: a kilometre off those around it, it counts as 0.
  const said = s.map(({ properties: p }) => p.dist_km);
  const km = said.map((v, i) => { const by = said.slice(Math.max(0, i - 3), i + 4).filter(Boolean).sort((a, b) => a - b); const off = v - by[by.length >> 1]; return off < -1 || (off > 1 && i === said.length - 1) ? 0 : v; });
  const missing = km.map((v) => !v);
  for (let i = km.length - 1, least = Infinity; i >= 0; i--) { if (km[i]) least = Math.min(least, km[i]); km[i] = least; }
  // The stops that say 0 have taken the next one's: they get the last one's instead.
  missing.forEach((none, i) => { if (none) km[i] = i ? km[i - 1] : 0; });
  return km.map((v) => v * 1000);
}

/** stops: the end of each sol it drove (and, for Curiosity, what it drove that sol and the place's older numbers), as src/mars/ground.ts reads them. line: the way between, in pieces, as it's missing in places. */
export async function route(get: (url: string) => Promise<Response>, now: Date, site: Site = SITES.perseverance) {
  const { mission } = site, place = placeOn(site), wide = site.cols * site.step * squeeze(site), high = site.rows * site.step;
  const file = <T>(name: string) => get(`${FILES}${mission}/Layers/json/${mission}_${name}.json`).then((r) => r.json() as Promise<T>);
  const [stops, drives] = await Promise.all([file<Stops>("waypoints"), file<Drives>("traverse")]);
  const driven = distances(stops.features, mission), days = new Map<number, number[]>(), ends: { at: P; sol: number }[] = [];
  let last: number[] | undefined;
  stops.features.forEach(({ properties: s, geometry: { coordinates: c } }, i) => {
    const [x, z] = place(c);
    if (!(x > 0 && x < wide && z > 0 && z < high)) throw new Error(`Sol ${s.sol} is off the map: widen it`);
    ends.push({ at: [x, z], sol: s.sol });
    const row = [s.sol, s.site, s.drive, round(x), round(z), round(c[2]), Math.round(driven[i])];
    if (mission === "MSL") {
      // Its total is rounded to 10 m, so what it drove that sol comes along. A stop it didn't drive to is only new numbers
      // for the same place: it takes them, and its old ones go at the end, as photos have either.
      const today = days.get(s.sol);
      if (last && s.dist_m < 0.5) { last.push(last[1], last[2]); [last[1], last[2]] = [s.site, s.drive]; return; }
      row.push(Math.round((today?.[7] ?? 0) + s.dist_m));
    }
    days.set(s.sol, last = row);
  });
  // A few drives start again from somewhere the rover had been, and nothing joins those.
  const line: { at: number[]; sol: number[] }[] = [];
  let end: P | null = null;
  const parts = drives.features.flatMap(({ properties: { sol }, geometry: g }) => (g.type === "LineString" ? [g.coordinates] : g.coordinates).map((c) => ({ way: c.map(place), sol })));
  for (const { way, sol } of mission === "MSL" ? dated(parts.map((q) => q.way), ends) : parts) {
    const joins = end !== null && Math.hypot(way[0][0] - end[0], way[0][1] - end[1]) < 10;
    if (!joins) line.push({ at: [], sol: [] });
    const to = line[line.length - 1];
    for (const [x, z] of thin(way).slice(joins ? 1 : 0)) { to.at.push(round(x), round(z)); to.sol.push(sol!); }
    end = way[way.length - 1];
  }
  return { fetched: `${now.toISOString().slice(0, 16)}Z`, stops: [...days.values()], line };
}
