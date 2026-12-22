import { fileURLToPath, URL } from "node:url";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      "@jse-transform/core": fileURLToPath(new URL("../core/src/index.ts", import.meta.url)),
      "@jse-transform/vue": fileURLToPath(new URL("../vue/src/index.ts", import.meta.url)),
    },
  },
  test: {
    environment: "happy-dom",
    include: ["test/**/*.spec.ts"],
    css: true,
    server: {
      deps: {
        inline: [
          "@jse-editor/vue-nuxt",
          "@jse-editor/vue",
          "@jse-editor/core",
          "@jse-editor/ui-schema",
        ],
      },
    },
  },
});
