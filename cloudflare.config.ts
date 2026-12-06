import { defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "the-crypto-race",
    compatibilityDate: "2026-12-05",
    assets: { notFoundHandling: "404-page" },
  }),
});
