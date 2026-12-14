import { useEffect } from "react";
import { pos$, rot$, piece$ } from "../state/streams.js";
import { board_to_spectrum } from "../engine/tetris.js";
import { useDispatch, useSelector } from "react-redux";
import { emit } from "../state/socketMiddleware.js";
import { Grid } from "./Grid.jsx";
import { useFlyd } from "../hooks/useFlyd.js";
import { useOwner } from "../hooks/useOwner.js";

const overlay_for = (status, is_owner, owner_name) => {
  const next = is_owner
    ? "Press Start game when everyone is in."
    : `Waiting for ${owner_name} to start.`;
  return {
    waiting: ["Ready?", next],
    starting: ["Get set", ""],
    game_over: ["Game over", next],
    game_win: ["You win", next],
  }[status];
};

export const Board = () => {
  const dispatch = useDispatch();
  const board = useSelector((state) => state.game_state.board);
  const gamemode = useSelector((state) => state.game_state.gamemode);
  const status = useSelector((state) => state.game_state.status);
  const pos = useFlyd(pos$);
  const rot = useFlyd(rot$);
  const piece = useFlyd(piece$);
  const { is_owner, owner_name } = useOwner();

  useEffect(() => {
    dispatch(emit("board_update", board_to_spectrum(board)));
  }, [board, dispatch]);

  const overlay = overlay_for(status, is_owner, owner_name);

  return (
    <div className="board_frame">
      <div className="board">
        <Grid
          board={board}
          gamemode={gamemode}
          pos={pos}
          rot={rot}
          piece={piece}
        />
      </div>
      {overlay && (
        <div className={`board_overlay ${status}`} role="status">
          <strong>{overlay[0]}</strong>
          {overlay[1] && <span>{overlay[1]}</span>}
        </div>
      )}
    </div>
  );
};
