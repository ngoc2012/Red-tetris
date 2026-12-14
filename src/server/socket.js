import { Player, check_name } from "./models/Player.js";
import { Game } from "./models/Game.js";
import { Status } from "../common/enums.js";
import { loginfo } from "./log.js";
import { players, rooms } from "./rooms.js";
import { join_room, leave_room } from "./rooms.js";
import { give_pieces } from "./rooms.js";
import { save_score } from "./rooms.js";
import { game_end } from "./rooms.js";

const RESERVED_ROOMS = ["lobby"];

export const check_room_name = (room_id) =>
  check_name(room_id) && !RESERVED_ROOMS.includes(room_id);

const noop = () => {};

export function socket_init(io) {
  loginfo("Initializing socket.io...");
  io.on("connection", (socket) => {
    loginfo("Socket connected: " + socket.id);
    socket.emit("connected", { id: socket.id });
    socket.join("lobby");
    players.set(socket.id, new Player());

    const current_room = () => {
      const player = players.get(socket.id);
      if (!player || !rooms.has(player.room)) return null;
      return rooms.get(player.room);
    };

    socket.on("rename", ({ new_name } = {}, callback = noop) => {
      callback({ success: players.get(socket.id).rename(new_name) });
    });

    socket.on("new_room", (callback = noop) => {
      const room_id = Game.next_free_id(rooms);
      rooms.set(room_id, new Game(io, socket.id, room_id));
      callback({ success: true, room_id: room_id });
      io.to("lobby").emit("room_update");
    });

    // URL: /<room>/<player_name> -> join the room, creating it if needed.
    // The first player in a room becomes its owner.
    socket.on("join_room", (payload, callback = noop) => {
      const { room_id, name } =
        payload && typeof payload === "object" ? payload : { room_id: payload };
      const player = players.get(socket.id);
      if (!check_room_name(room_id)) {
        callback({ success: false, error: "Invalid room name" });
        return;
      }
      if (name !== undefined && !check_name(name)) {
        callback({ success: false, error: "Invalid player name" });
        return;
      }
      if (rooms.has(room_id) && rooms.get(room_id).status === Status.PLAYING) {
        callback({ success: false, error: "Game already in progress" });
        return;
      }
      if (
        rooms.has(room_id) &&
        rooms.get(room_id).has_name(name ?? player.name)
      ) {
        callback({ success: false, error: "Name already taken in this room" });
        return;
      }
      if (rooms.has(player.room) && player.room !== room_id) {
        leave_room(io, socket, player.room);
      }
      if (name !== undefined) player.rename(name);
      if (!rooms.has(room_id)) {
        rooms.set(room_id, new Game(io, socket.id, room_id));
      }
      const room = rooms.get(room_id);
      if (room.deleteTimeout) {
        clearTimeout(room.deleteTimeout);
        room.deleteTimeout = null;
      }
      join_room(socket, room_id);
      callback({ success: true, room: room.get_info() });
      io.to("lobby").emit("room_update");
    });

    socket.on("leave_room", (room_id) => {
      if (rooms.has(room_id)) {
        leave_room(io, socket, room_id);
        players.get(socket.id).room = "lobby";
        socket.join("lobby");
        io.to("lobby").emit("room_update");
      }
    });

    socket.on("room_list", (callback = noop) => {
      callback([...rooms].map(([id, room]) => ({ id, status: room.status })));
    });

    socket.on("game_start", (room_id, callback = noop) => {
      const room = rooms.get(room_id);
      if (room && room.owner === socket.id && !room.is_playing) {
        room.start_game(io);
        io.to(room_id).emit("game_prep");
        io.to("lobby").emit("room_update");
        give_pieces(io, room_id, 4);
        callback({ success: true });
        io.to(room_id).emit("game_start", room.get_info());
      } else {
        callback({ success: false });
      }
    });

    socket.on("gamemode", (gamemode, room_id) => {
      const room = rooms.get(room_id);
      if (room && room.owner === socket.id && !room.is_playing) {
        room.gamemode = gamemode;
        io.to(room_id).emit("gamemode", gamemode);
      }
    });

    socket.on("spectrums", (callback = noop) => {
      const room = current_room();
      if (!room || room.players.size < 2) {
        callback(null);
        return;
      }
      callback(room.spectrums(socket.id));
    });

    socket.on("board_update", ({ spectrum, penalty } = {}) => {
      const room = current_room();
      if (!room) return;
      const player = room.update_spectrum(socket.id, spectrum, penalty);
      if (!player) return;
      socket.to(room.id).emit("spectrum", {
        id: socket.id,
        name: players.get(socket.id).name,
        score: player.score,
        spectrum: player.spectrum,
        penalty: player.penalty,
      });
    });

    socket.on("game_over", (room_id) => {
      const room = rooms.get(room_id);
      if (!room) return;
      const score = room.get_score(socket.id);
      room.game_over(socket.id);
      game_end(io, room_id);
      loginfo(`${socket.id} has topped out with score ${score}`);
      save_score(socket.id, score, room_id, "game_over");
    });

    socket.on("cleared_a_line", (rows_cleared) => {
      const room = current_room();
      if (!room || !Number.isInteger(rows_cleared) || rows_cleared < 1) return;
      const score = room.update_score(
        socket.id,
        Math.max(0, 200 * rows_cleared - 100 + 100 * (rows_cleared === 4))
      );
      room.clear_rows(rows_cleared);

      io.to(room.id).emit("score_update", {
        id: socket.id,
        score: score,
      });

      if (rows_cleared > 1) {
        socket.to(room.id).emit("penalty", rows_cleared - 1);
        loginfo(
          `all players receive ${rows_cleared - 1} garbage rows from ${socket.id}`
        );
      }
    });

    socket.on("next_piece", () => {
      const room = current_room();
      if (!room) return;
      give_pieces(io, room.id, 1);
    });

    socket.on("disconnecting", () => {
      const room = current_room();
      if (room) leave_room(io, socket, room.id);
    });

    socket.on("disconnect", () => {
      loginfo("User disconnected: " + socket.id);
      players.delete(socket.id);
    });
  });
}
