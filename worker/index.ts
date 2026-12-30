// API Worker:
//   /api/mars/route      Perseverance's route, from NASA's rover-map files (route.ts)
//   /api/mars/sol/<n>    its photos of a sol, picked from NASA's raw-image feed (photos.ts)
//   /api/mars/sol/now    its newest ones
//   /api/mars/curiosity/route    Curiosity's route
// The spacecraft need no route: scripts/build-spacecraft.mjs writes their paths to a file before each publish.
// The planets' photos need no route: src/data/photos.ts lists them, and the browser loads them from NASA.
// The NASA API key will live in a Worker secret, never in the client.
import { keep, newestPhotos, solPhotos, type SolPhotos } from "./photos";
import { route, SITES } from "./route";

/** From NASA, kept by Cloudflare for a while, so many visitors make one request. */
async function get(url: string, seconds: number) {
  const ask = () => fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(20000), cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": seconds, "300-599": 0 } } });
  let r = await ask();
  if (r.status >= 500) r = await ask(); // its photo feed is out for a moment now and then
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r;
}
/** Whole Mars days since the landing, to a day or so: enough to tell a new sol from an old one. */
const solNow = () => Math.floor((Date.now() - Date.UTC(2021, 1, 18, 20, 43)) / 88775244);

const json = (body: unknown, seconds: number) => Response.json(body, { headers: { "Cache-Control": `public, max-age=${seconds}` } });

async function mars(path: string): Promise<Response | null> {
  if (path === "route") return json(await route((url) => get(url, 1800), new Date()), 1800);
  if (path === "curiosity/route") return json(await route((url) => get(url, 1800), new Date(), SITES.curiosity), 1800);
  const answer = (found: SolPhotos, seconds: number) => json(found, found.whole ? seconds : 60);
  if (path === "sol/now") return answer(await newestPhotos(get), 600);
  const sol = /^sol\/(\d{1,5})$/.exec(path)?.[1];
  if (!sol || Number(sol) > solNow() + 2) return null;
  const found = await solPhotos(get, Number(sol), solNow());
  // None yet can be some in an hour, whatever the sol.
  return answer(found, found.photos.length ? keep(found.sol, solNow()) : 600);
}

export default {
  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/health") return Response.json({ ok: true, time: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
    if (pathname.startsWith("/api/mars/") && request.method === "GET") {
      try {
        const found = await mars(pathname.slice(10));
        if (found) return found;
      } catch (e) {
        console.error(e);
        return Response.json({ error: "NASA didn't answer" }, { status: 502, headers: { "Cache-Control": "no-store" } });
      }
    }
    return Response.json({ error: "Not found" }, { status: 404 });
  },
} satisfies ExportedHandler;
