// Perseverance's route from NASA's rover-map files, trimmed to what the Mars view draws (docs/plans/mars-surface.md).
// The Worker answers /api/mars/route with it, and scripts/build-route.mjs saves a copy before each publish, for when NASA is down.

const ROVER = "https://mars.nasa.gov/mmgis-maps/M20/Layers/json/";
/** The ground's north-west corner and size, in metres on the sphere its maps are drawn on: public/mars/ground.json. */
export const MAP = { east: 4573663.250853, north: 1103693.140188, radius: 3396190, cols: 1100, rows: 900, step: 20 };
/** Its maps measure east along the equator; at the rover the ground is this much narrower. */
const SQUEEZE = Math.cos((MAP.north - (MAP.rows * MAP.step) / 2) / MAP.radius);

type LonLat = [number, number, number?];
interface Stops { features: { properties: { sol: number; site: number; drive: number; dist_total_m: number }; geometry: { coordinates: [number, number, number] } }[] }
interface Drives { features: { properties: { sol: number }; geometry: { coordinates: LonLat[] } }[] }
type P = [x: number, z: number];

/** Metres east and south of the corner. */
const place = ([lon, lat]: readonly [number, number, number?]): P => [((lon * Math.PI) / 180 * MAP.radius - MAP.east) * SQUEEZE, MAP.north - (lat * Math.PI) / 180 * MAP.radius];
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

/** stops: the end of each sol it drove, as src/mars/ground.ts reads them. line: the way between, in pieces, as it's missing in places. */
export async function route(get: (url: string) => Promise<Response>, now: Date) {
  const [stops, drives] = await Promise.all([get(`${ROVER}M20_waypoints.json`).then((r) => r.json() as Promise<Stops>), get(`${ROVER}M20_traverse.json`).then((r) => r.json() as Promise<Drives>)]);
  // NASA's running distance is 0 at a stop in the middle of a drive.
  const days = new Map<number, number[]>();
  let driven = 0;
  for (const { properties: s, geometry: { coordinates: c } } of stops.features) {
    driven = Math.max(driven, s.dist_total_m);
    const [x, z] = place(c);
    if (!(x > 0 && x < MAP.cols * MAP.step * SQUEEZE && z > 0 && z < MAP.rows * MAP.step)) throw new Error(`Sol ${s.sol} is off the map: widen it`);
    days.set(s.sol, [s.sol, s.site, s.drive, round(x), round(z), round(c[2]), Math.round(driven)]);
  }
  // A few drives start again from somewhere the rover had been, and nothing joins those.
  const line: { at: number[]; sol: number[] }[] = [];
  let end: P | null = null;
  for (const { properties: { sol }, geometry } of drives.features) {
    const way = geometry.coordinates.map(place), joins = end !== null && Math.hypot(way[0][0] - end[0], way[0][1] - end[1]) < 10;
    if (!joins) line.push({ at: [], sol: [] });
    const to = line[line.length - 1];
    for (const [x, z] of thin(way).slice(joins ? 1 : 0)) { to.at.push(round(x), round(z)); to.sol.push(sol); }
    end = way[way.length - 1];
  }
  return { fetched: `${now.toISOString().slice(0, 16)}Z`, stops: [...days.values()], line };
}
