import { useEffect } from "react";
import socket from "../socket.js";
import { setGamemode, setLevel, setMode, setOwner, setStatus } from "../state/store.js";
import { reset } from "../engine/reset.js";
import { next_pieces$ } from "../state/streams.js";
import { receive_penalty } from "../engine/move_piece.js";
import { store } from "../state/store.js";


export const useGameConnect = () => {

  const game_prep = () => {
    reset();
    store.dispatch(setStatus("starting"));
  };

  const game_start = (room) => {
    store.dispatch(setMode(room.mode));
    store.dispatch(setGamemode(room.gamemode));
    store.dispatch(setLevel(room.level));
    store.dispatch(setStatus("playing"));
  };

  const game_over = () => {};

  const update_owner = (owner) => {
    store.dispatch(setOwner(owner));
  };

  const game_win = () => {
    console.log("GG");
    store.dispatch(setStatus("game_win"));
  };

  const receive_next_piece = (new_piece) => {
    next_pieces$(next_pieces$().concat(new_piece));
  };

  const change_gamemode = (gamemode) => {
    store.dispatch(setGamemode(gamemode));
  };

  const update_level = (level) => {
    store.dispatch(setLevel(level));
  }

  useEffect(() => {
    socket.on("game_prep", game_prep);
    socket.on("game_start", game_start);
    socket.on("game_over", game_over);
    socket.on("game_win", game_win);
    socket.on("next_piece", receive_next_piece);
    socket.on("penalty", receive_penalty);
    socket.on("level", update_level);
    socket.on("gamemode", change_gamemode);
    socket.on("owner", update_owner);
    return () => {
      socket.off("game_prep", game_prep);
      socket.off("game_start", game_start);
      socket.off("game_over", game_over);
      socket.off("game_win", game_win);
      socket.off("next_piece", receive_next_piece);
      socket.off("penalty", receive_penalty);
      socket.off("level", update_level);
      socket.off("gamemode", change_gamemode);
      socket.off("owner", update_owner);
    };
  }, []);

};
