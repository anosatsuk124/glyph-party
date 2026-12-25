import { bindings, defineConfig, exports } from "cf/config";

const workerName = "glyph-party";

// biome-ignore lint/style/noDefaultExport: The configuration loader imports the default export.
export default defineConfig({
  worker: {
    name: workerName,
    compatibilityDate: "2026-04-01",
    entrypoint: "server/worker.ts",
    workersDev: true,
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*"],
    },
    env: {
      ROOMS: bindings.durableObject({
        worker: workerName,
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
