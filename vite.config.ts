import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

// One dev server for the React app and the Worker (/api/*), matching production.
export default defineConfig({
  plugins: [react(), cloudflare()],
});
