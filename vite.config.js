import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import params from "./params.js";

// https://vite.dev/config/
// In dev (`npm run dev`), forward socket.io and the API to the game server
// started with `npm run server`.
const target = `http://localhost:${params.server.port}`;

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/ws": {
        target,
        ws: true,
      },
      "/api": {
        target,
      },
    },
  },
});
