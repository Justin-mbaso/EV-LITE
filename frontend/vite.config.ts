import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { validateProductionEnvironment } from "./scripts/production-environment.mjs";

export default defineConfig(({ command, mode }) => {
  if (command === "build") validateProductionEnvironment({ ...loadEnv(mode, process.cwd(), "VITE_"), ...process.env });
  return {
  server: {
    host: "127.0.0.1",
    port: 5175,
    strictPort: true,
    proxy: { "/api": "http://localhost:3001" },
  },
  cacheDir: ".local/vite",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  };
});
