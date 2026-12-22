import { fileURLToPath, URL } from "node:url";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      "@jse-transform/core": fileURLToPath(
        new URL("../../packages/core/src/index.ts", import.meta.url),
      ),
      "@jse-transform/vue": fileURLToPath(
        new URL("../../packages/vue/src/index.ts", import.meta.url),
      ),
      "@jse-transform/vue-nuxt": fileURLToPath(
        new URL("../../packages/vue-nuxt/src/index.ts", import.meta.url),
      ),
    },
  },
  server: {
    port: 4330,
    host: "0.0.0.0",
  },
});
