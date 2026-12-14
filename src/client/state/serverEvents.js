// What the client does when the server sends an event.
// Called by the socket middleware with (payload, store).
import { request } from "./socketMiddleware.js";
import {
  setId, setScore, setStatus, setMode, setGamemode, setLevel, setOwner,
  setRooms, updateSpectrum, removeSpectrum,
} from "./slices.js";
import { next_pieces$ } from "./streams.js";
import { reset } from "../engine/reset.js";
import { receive_penalty } from "../engine/move_piece.js";

export const refresh_rooms = ({ dispatch }) =>
  dispatch(request("room_list")).then((rooms) => dispatch(setRooms(rooms ?? [])));

export const serverEvents = {
  // our own id is how we know whether we are the room owner
  connect: (id, { dispatch }) => dispatch(setId(id)),
  connected: ({ id }, { dispatch }) => dispatch(setId(id)),

  score_update: ({ id, score }, { dispatch, getState }) => {
    if (id === getState().player.id) dispatch(setScore(score));
  },

  room_update: (_, store) => refresh_rooms(store),

  game_prep: (_, { dispatch }) => {
    reset();
    dispatch(setStatus("starting"));
  },
  game_start: (room, { dispatch }) => {
    dispatch(setMode(room.mode));
    dispatch(setGamemode(room.gamemode));
    dispatch(setLevel(room.level));
    if (room.owner) dispatch(setOwner(room.owner));
    dispatch(setStatus("playing"));
  },
  game_win: (_, { dispatch }) => dispatch(setStatus("game_win")),

  next_piece: (piece) => next_pieces$(next_pieces$().concat(piece)),
  penalty: (rows) => receive_penalty(rows),

  level: (level, { dispatch }) => dispatch(setLevel(level)),
  gamemode: (gamemode, { dispatch }) => dispatch(setGamemode(gamemode)),
  owner: (owner, { dispatch }) => dispatch(setOwner(owner)),

  spectrum: (data, { dispatch }) => dispatch(updateSpectrum(data)),
  player_leave: (id, { dispatch }) => dispatch(removeSpectrum(id)),
};
