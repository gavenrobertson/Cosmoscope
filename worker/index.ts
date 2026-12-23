// API Worker. v0: health check only. Planned routes (see docs/brief.md, Data sources):
//   /api/mars/raw  NASA raw-image feed (Perseverance), cached per sol
// The spacecraft need no route: scripts/build-spacecraft.mjs writes their paths to a file before each publish.
// The photos need no route: src/data/photos.ts lists them, and the browser loads them from NASA.
// The NASA API key will live in a Worker secret, never in the client.

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") {
      return Response.json({ ok: true, time: new Date().toISOString() });
    }
    return Response.json({ error: "Not found" }, { status: 404 });
  },
} satisfies ExportedHandler;
