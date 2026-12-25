import { defineConfig } from "vite";
import solid from "vite-plugin-solid";

export default defineConfig({
  root: "web",
  plugins: [solid()],
  server: { proxy: { "/api": { target: "http://127.0.0.1:8787", ws: true } } },
  build: { outDir: "../dist", emptyOutDir: true },
});
