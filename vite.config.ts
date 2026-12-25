import { defineConfig } from "vite";
import solid from "vite-plugin-solid";

// biome-ignore lint/style/noDefaultExport: The configuration loader imports the default export.
export default defineConfig({
  root: "web",
  plugins: [solid()],
  server: { proxy: { "/api": { target: "http://127.0.0.1:8787", ws: true } } },
  build: { outDir: "../dist", emptyOutDir: true },
});
