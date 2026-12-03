import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": {
          target: env.API_PROXY_TARGET || "http://127.0.0.1:8080",
          changeOrigin: true,
          xfwd: true,
        },
        "/temp": {
          target: env.API_PROXY_TARGET || "http://127.0.0.1:8080",
          changeOrigin: true,
          xfwd: true,
        },
      },
    },
    build: {
      outDir: fileURLToPath(
        new URL("../src/main/resources/static", import.meta.url),
      ),
      // Keep any existing Spring static resources; generated bundles use their own directory.
      emptyOutDir: false,
      assetsDir: "zako-assets",
      target: "es2022",
    },
  };
});
