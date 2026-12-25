import { defineWranglerConfig } from "wrangler/experimental-config";

// biome-ignore lint/style/noDefaultExport: The configuration loader imports the default export.
export default defineWranglerConfig({
  assetsDirectory: "./dist",
});
