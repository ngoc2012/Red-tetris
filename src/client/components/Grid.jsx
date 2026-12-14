import React from "react";
import { Square } from "./Square.jsx";
import { WIDTH, LENGTH, BUFFER } from "../../common/constants.js";
import { board_to_block, add_block_to_board, drop_pos } from "../engine/tetris.js";
import { tetrominoes } from "../../common/tetrominoes.js";
import { Gamemode } from "../../common/enums.js";

// Cells covered by `piece` if it were placed at `pos` (pure helper).
const piece_mask = (piece, pos, rot) =>
  piece
    ? add_block_to_board(Array(WIDTH * (LENGTH + BUFFER)).fill(""), piece, pos, rot)
    : null;

export const Grid = ({ board, gamemode, piece, pos, rot }) => {
  const ghost = piece ? piece_mask(piece, drop_pos(board, piece, pos, rot), rot) : null;

  const gridSquares = Array.from({ length: WIDTH * (LENGTH + BUFFER) }).map((_, i) => {
    const row = Math.floor(i / WIDTH);
    const col = (i + WIDTH) % WIDTH;
    const [block_col, block_row] = board_to_block(pos, col, row);

    const isPieceBlock =
      piece &&
      block_row >= 0 &&
      block_row <= tetrominoes[piece][rot].length - 1 &&
      block_col >= 0 &&
      block_col <= tetrominoes[piece][rot][0].length - 1 &&
      tetrominoes[piece][rot][block_row][(block_col + WIDTH) % WIDTH] === 1;

    return isPieceBlock ? (
      <Square key={i} color={piece} filled={true} blocked={false} />
    ) : (
      <Square
        key={i}
        color={board[i]}
        filled={board[i] !== "" && gamemode !== Gamemode.INVIS}
        blocked={board[i] === "X"}
        ghost={ghost && ghost[i] !== "" && board[i] === "" ? piece : undefined}
      />
    );
  });

  return <>{gridSquares.slice(BUFFER * WIDTH)}</>;
};
