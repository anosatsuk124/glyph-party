import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";
import solid from "vite-plugin-solid";

// biome-ignore lint/style/noDefaultExport: The configuration loader imports the default export.
export default defineConfig({
  publicDir: "web/public",
  plugins: [solid(), cloudflare()],
});
