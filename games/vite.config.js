import { existsSync, readdirSync } from "node:fs";
import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  base: "./",
  resolve: { dedupe: ["three"] },
  server: { fs: { allow: [".."] } },
  build: {
    // The console serves this directory in dev and copies it into its Pages build.
    outDir: "../console/public/games",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        // Keep stable Three.js code cached across gameplay changes.
        manualChunks(id) {
          if (id.endsWith("/three/build/three.core.js")) return "three-core";
          if (id.endsWith("/three/build/three.module.js"))
            return "three-renderer";
        },
      },
      input: [
        "emberwick",
        "tilt-grand-prix",
        "night-market-throwdown",
        "breakwater",
        "fjordrush",
        "studio",
        "upstream",
        ...readdirSync(".").filter((name) =>
          existsSync(resolve(name, "cartridge.json")),
        ),
      ].map((name) => resolve(name, "index.html")),
    },
  },
});
