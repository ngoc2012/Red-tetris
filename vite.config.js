import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import params from "./params.js";

// In dev (`npm run dev`), forward socket.io and the API to the game server
// started with `npm run server`.
const target = `http://localhost:${params.server.port}`;

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/ws/red/socket.io": { target, ws: true },
      "/api": target,
    },
  },
  test: {
    exclude: ["node_modules", "dist", "tmp"],
    environment: "jsdom",
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/**"],
      exclude: ["src/**/*.test.{js,jsx}", "src/client/test-utils.js"],
      thresholds: {
        functions: 70,
        statements: 70,
        lines: 70,
        branches: 50,
      },
    },
  },
});
