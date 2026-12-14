// Pure board / piece logic.
// Every function here takes all its inputs as arguments and returns a new
// value: no store, no streams, no socket, no mutation of its arguments.
import {
  BUFFER,
  LEFT,
  RIGHT,
  ROT,
  WIDTH,
  LENGTH,
} from "../../common/constants.js";
import { tetrominoes } from "../../common/tetrominoes.js";

export const PENALTY = "X";

export const empty_board = () =>
  Array.from({ length: (LENGTH + BUFFER) * WIDTH }).fill("");

export const next_rot = (piece, rot) => (rot + 1) % tetrominoes[piece].length;

export const board_to_block = (pos, col, row) => [
  (col - (pos % WIDTH) + WIDTH) % WIDTH,
  row - Math.floor(pos / WIDTH) - (col - (pos % WIDTH) < 0 || pos < 0),
];

export const block_to_board = (pos, col, row) => [
  ((pos % WIDTH) + col) % WIDTH,
  Math.floor(pos / WIDTH) + row + ((pos % WIDTH) + col >= WIDTH),
];

const is_free = (cell) => cell === "" || cell === undefined;

export const can_move = (board, piece, pos, direction, rotation) => {
  const shape = tetrominoes[piece][rotation];
  const size = shape.length;
  const center_col = ((pos % WIDTH) + size / 2) % WIDTH;
  return shape.flat(1).every((v, i) => {
    if (v !== 1) return true;
    const [board_col, board_row] = block_to_board(pos, i % size, Math.floor(i / size));
    return !(
      board_row >= LENGTH + BUFFER ||
      board_col < 0 ||
      (board_col === 0 && direction === RIGHT) ||
      (board_col === WIDTH - 1 && direction === LEFT) ||
      (Math.abs(board_col - center_col) > 4 && direction & ROT) ||
      !is_free(board[board_row * WIDTH + board_col])
    );
  });
};

// Returns the new { pos, rot } after a rotation attempt (with wall kicks),
// or the unchanged one if the piece cannot rotate.
export const rotate = (board, piece, pos, rot) => {
  const nr = next_rot(piece, rot);
  const kicks = [
    [0, ROT],
    [1, RIGHT | ROT],
    [-1, LEFT | ROT],
    ...(piece === "I" && rot === 1 ? [[2, RIGHT | ROT]] : []),
    ...(piece === "I" && rot === 3 ? [[-2, LEFT | ROT]] : []),
  ];
  const kick = kicks.find(([dx, dir]) => can_move(board, piece, pos + dx, dir, nr));
  return kick ? { pos: pos + kick[0], rot: nr } : { pos, rot };
};

// Position the piece lands on when hard-dropped.
export const drop_pos = (board, piece, pos, rot) => {
  const fall = (p) =>
    can_move(board, piece, p + WIDTH, 0, rot) ? fall(p + WIDTH) : p;
  return fall(pos);
};

export const add_block_to_board = (board, piece, pos, rot) => {
  const shape = tetrominoes[piece][rot];
  return board.map((v, i) => {
    const [block_col, block_row] = board_to_block(pos, i % WIDTH, Math.floor(i / WIDTH));
    return block_row >= 0 &&
      block_row < shape.length &&
      block_col >= 0 &&
      block_col < shape[0].length &&
      shape[block_row][block_col] === 1
      ? piece
      : v;
  });
};

const rows_of = (board) =>
  Array.from({ length: board.length / WIDTH }, (_, r) =>
    board.slice(r * WIDTH, (r + 1) * WIDTH)
  );

const is_full = (row) => row.every((v) => v !== "" && v !== PENALTY);

// Removes full rows (penalty rows are indestructible).
// Returns { board, cleared }.
export const clear_full_rows = (board) => {
  const kept = rows_of(board).filter((row) => !is_full(row));
  const cleared = board.length / WIDTH - kept.length;
  return {
    board: [...Array(cleared * WIDTH).fill(""), ...kept.flat()],
    cleared,
  };
};

// Pushes `rows` indestructible lines at the bottom of the board.
export const add_penalty = (board, rows) =>
  rows <= 0
    ? board
    : [...board.slice(rows * WIDTH), ...Array(rows * WIDTH).fill(PENALTY)];

// After the board moved up, lift the falling piece until it fits again.
export const lift_piece = (board, piece, pos, rot) =>
  piece && !can_move(board, piece, pos, 0, rot) && pos - WIDTH >= 0
    ? lift_piece(board, piece, pos - WIDTH, rot)
    : pos;

export const is_topped_out = (board) =>
  board.some((v, i) => i < BUFFER * WIDTH && v !== "");

// For each column, height of the highest occupied cell (0 = empty),
// plus the number of penalty rows.
export const board_to_spectrum = (board) => {
  const visible = board.slice(BUFFER * WIDTH);
  const rows = visible.length / WIDTH;
  const penalty = rows_of(visible).filter((row) => row[0] === PENALTY).length;
  const playable = visible.slice(0, (rows - penalty) * WIDTH);
  const spectrum = Array.from({ length: WIDTH }, (_, col) => {
    const first = rows_of(playable).findIndex((row) => row[col] !== "");
    return first === -1 ? 0 : rows - first;
  });
  return { spectrum, penalty };
};
