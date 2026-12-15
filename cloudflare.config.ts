import { defineConfig } from "@cloudflare/config";

// The Worker serves the built app as static assets and answers /api/*.
// /api/* is the proxy and cache for NASA and JPL data (see worker/index.ts).
export default defineConfig({
  worker: {
    name: "cosmoscope",
    compatibilityDate: "2026-12-01",
    entrypoint: "./worker/index.ts",
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*"],
    },
  },
});
