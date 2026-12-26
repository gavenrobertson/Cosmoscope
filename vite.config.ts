import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

/** Writes the app chunk's address and size into index.html, so src/main.tsx can count it as it comes, and asks for
 *  its styles at once, which would otherwise wait for it. */
const appChunk = (): Plugin => ({
  name: "app-chunk",
  transformIndexHtml: {
    order: "post",
    handler: (_, { bundle }) => Object.values(bundle ?? {}).flatMap((c) => c.type === "chunk" && c.facadeModuleId?.endsWith("/src/App.tsx")
      ? [{ tag: "meta", attrs: { name: "app-chunk", content: `/${c.fileName}`, "data-size": String(Buffer.byteLength(c.code)) }, injectTo: "head" as const },
        ...[...c.viteMetadata?.importedCss ?? []].map((css) => ({ tag: "link", attrs: { rel: "preload", as: "style", crossorigin: "", href: `/${css}` }, injectTo: "head" as const }))]
      : []),
  },
});

// One dev server for the React app and the Worker (/api/*), matching production.
export default defineConfig({
  plugins: [react(), cloudflare(), appChunk()],
});
