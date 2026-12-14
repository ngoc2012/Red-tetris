import http from "http";
import express from "express";
import path from "path";
import fs from "fs";
import { Server as SocketIO } from "socket.io";
import params from "../../params.js";
import { socket_init } from "./socket.js";
import { loginfo } from "./log.js";
import { HISTORY_FILE } from "./rooms.js";
import { player_stats, stats_for } from "../common/scores.js";

const __dirname = process.cwd();

// --- pure async initApp (no callbacks) ---
async function initApp(server, app, { host, port }) {
  app.use((req, res, next) => {
    res.setHeader("ngrok-skip-browser-warning", "true");
    next();
  });

  app.use(express.static(path.join(__dirname, "public")));
  app.use(express.static(path.join(__dirname, "dist")));

  const read_history = () => {
    if (!fs.existsSync(HISTORY_FILE)) return [];
    return JSON.parse(fs.readFileSync(HISTORY_FILE, "utf-8"));
  };

  // Every saved game, newest first
  app.get("/api/history", (req, res) => {
    res.json(read_history().reverse());
  });

  // Saved results per player (best score, games, wins)
  app.get("/api/players", (req, res) => {
    res.json(player_stats(read_history()));
  });

  app.get("/api/players/:name", (req, res) => {
    res.json(stats_for(read_history(), req.params.name));
  });

  // SPA fallback: any other GET (e.g. /<room>/<player_name>) serves the client
  app.get("/{*splat}", (req, res, next) => {
    if (path.extname(req.path)) return next(); // missing static file -> 404
    const index = path.join(__dirname, "dist", "index.html");
    if (!fs.existsSync(index)) return next();
    res.sendFile(index);
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  console.log(`✅ Server running on http://${host}:${port}`);
}

// --- pure async create() ---
export async function create({ host, port }) {
  const app = express();
  const server = http.createServer(app);

  await initApp(server, app, { host, port });

  const io = new SocketIO(server, {
    cors: { origin: "*" },
    path: "/ws/red/socket.io",
    transports: ["websocket"],
  });

  socket_init(io);

  async function stop() {
    await new Promise((resolve) => io.close(() => resolve()));
    loginfo("Engine stopped.");
  }

  return { stop, port: server.address().port };
}

// --- Run immediately if this file is executed directly ---
if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    await create(params.server);
  } catch (err) {
    console.error("❌ Failed to start server:", err);
  }
}
