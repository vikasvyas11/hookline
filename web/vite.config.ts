import { defineConfig } from "vite";
export default defineConfig({
  build: { outDir: "dist", chunkSizeWarningLimit: 4000 },
  server: { proxy: { "/api": "http://localhost:3101", "/media": "http://localhost:3101", "/thumb": "http://localhost:3101" } },
});
