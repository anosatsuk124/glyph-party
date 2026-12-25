import { bindings, defineConfig, exports } from "cf/config";

// biome-ignore lint/style/noDefaultExport: The configuration loader imports the default export.
export default defineConfig({
  worker: {
    name: "glyph-party",
    compatibilityDate: "2026-04-01",
    entrypoint: "server/worker.ts",
    workersDev: true,
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*"],
    },
    env: {
      ROOMS: bindings.durableObject({
        worker: "glyph-party",
        exportName: "Room",
      }),
    },
    exports: {
      Room: exports.durableObject({
        storage: "sqlite",
      }),
    },
  },
});
