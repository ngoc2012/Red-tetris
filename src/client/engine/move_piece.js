// Side-effect layer: reads the current state (store + streams), calls the
// pure functions from tetris.js, then writes the results back.
import { PieceState, Status } from "../../common/enums.js";
import { next_pieces$, fall_count$, lock_count$,
  piece$, pos$, rot$, state$ } from "../state/streams.js";
import { emit } from "../state/socketMiddleware.js";
import { store, setBoard, setStatus } from "../state/store.js";
import {
  can_move,
  rotate,
  drop_pos,
  add_block_to_board,
  clear_full_rows,
  add_penalty,
  lift_piece,
  is_topped_out,
} from "./tetris.js";

const current_board = () => store.getState().game_state.board;

const play_clear_sound = () => {
  if (typeof Audio === "undefined") return;
  const audio = new Audio(`${import.meta.env.BASE_URL}tetris-line-clear-sound.mp3`);
  audio.play().catch(() => {});
};

export const fits = (pos, direction, rotation) =>
  can_move(current_board(), piece$(), pos, direction, rotation);

export const init_new_piece = () => {
  fall_count$(0);
  lock_count$(0);
  pos$(3);
  rot$(0);
  piece$(next_pieces$()[0]);
  next_pieces$(next_pieces$().slice(1));
  state$(PieceState.FALLING);
  store.dispatch(emit("next_piece"));
};

export const place_piece = () => {
  const placed = add_block_to_board(current_board(), piece$(), pos$(), rot$());
  const { board, cleared } = clear_full_rows(placed);
  store.dispatch(setBoard(board));
  if (is_topped_out(board)) {
    store.dispatch(setStatus("game_over"));
    return;
  }
  if (cleared > 0) {
    play_clear_sound();
    store.dispatch(emit("cleared_a_line", cleared));
  }
  init_new_piece();
};

export const rotate_piece = () => {
  const { pos, rot } = rotate(current_board(), piece$(), pos$(), rot$());
  pos$(pos);
  rot$(rot);
};

export const hard_drop = () => {
  pos$(drop_pos(current_board(), piece$(), pos$(), rot$()));
  place_piece();
};

export const receive_penalty = (rows) => {
  if (rows <= 0 || store.getState().game_state.status !== Status.PLAYING) return;
  const board = add_penalty(current_board(), rows);
  store.dispatch(setBoard(board));
  pos$(lift_piece(board, piece$(), pos$(), rot$()));
};
