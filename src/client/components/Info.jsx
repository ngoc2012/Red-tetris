import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { Gamemode, Status } from "../../common/enums.js";
import { emit, request } from "../state/socketMiddleware.js";
import { setStatus } from "../state/store.js";
import { basename$ } from "../state/streams.js";
import { useOwner } from "../hooks/useOwner.js";
import { Pieces } from "./Pieces.jsx";
import { Spectrums } from "./Spectrums.jsx";

const STATUS_TEXT = {
  waiting: "Waiting to start",
  starting: "Starting",
  playing: "Playing",
  game_over: "Game over",
  game_win: "You win",
};

const MODE_TEXT = {
  [Gamemode.NORMAL]: "Normal",
  [Gamemode.INVIS]: "Invisible pile",
  [Gamemode.ACCEL]: "Speeds up",
};

// Best saved score of this player, refreshed after every game.
const usePersonalBest = (name, status) => {
  const [best, setBest] = useState(0);
  useEffect(() => {
    if (!name || status === Status.PLAYING) return;
    let alive = true;
    fetch(`${basename$()}api/players/${encodeURIComponent(name)}`)
      .then((res) => res.json())
      .then((stats) => alive && setBest(stats.best ?? 0))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [name, status]);
  return best;
};

export const Info = () => {
  const dispatch = useDispatch();
  const status = useSelector((state) => state.game_state.status);
  const score = useSelector((state) => state.game_state.score);
  const room_id = useSelector((state) => state.game_state.room_id);
  const gamemode = useSelector((state) => state.game_state.gamemode);
  const level = useSelector((state) => state.game_state.level);
  const name = useSelector((state) => state.player.name);
  const best = Math.max(usePersonalBest(name, status), score);
  const { is_owner, owner_name } = useOwner();

  const start_game = () => {
    dispatch(request("game_start", room_id)).then((response) => {
      if (response.success) {
        dispatch(setStatus(Status.PLAYING));
      }
    });
  };

  const change_gamemode = (e) => {
    if (!Object.values(Gamemode).includes(e.target.value)) return;
    dispatch(emit("gamemode", e.target.value, room_id));
  };

  const playing = status === Status.PLAYING;

  return (
    <div className="info">
      <header className="room">
        <h1>{room_id}</h1>
        <p>Playing as {name}</p>
        <p className="host">
          {is_owner ? "You are the host" : `Host: ${owner_name}`}
        </p>
      </header>

      <section className="next">
        <h2>Next</h2>
        <Pieces />
      </section>

      <section className="game_info">
        <dl title="score" className="score">
          <div>
            <dt>Score</dt>
            <dd>{score}</dd>
          </div>
          <div>
            <dt>Level</dt>
            <dd>{level}</dd>
          </div>
          <div className="best">
            <dt>Your best</dt>
            <dd>{best}</dd>
          </div>
        </dl>
        <p title="status" className={`status ${status}`}>
          {STATUS_TEXT[status] ?? status}
        </p>
        <label className="mode">
          <span>Mode</span>
          <select
            onChange={change_gamemode}
            value={gamemode}
            disabled={playing || !is_owner}
            title={is_owner ? undefined : "Only the host can change the mode"}
          >
            {Object.entries(Gamemode).map(([key, value]) => (
              <option key={key} value={value}>
                {MODE_TEXT[value] ?? value}
              </option>
            ))}
          </select>
        </label>
        {is_owner ? (
          <button
            className="button start_game"
            onClick={start_game}
            disabled={playing}
          >
            Start game
          </button>
        ) : (
          !playing && (
            <p className="host_note">Waiting for {owner_name} to start</p>
          )
        )}
        <Link to="/" className="button leave">
          Leave room
        </Link>
      </section>

      <section className="opponents">
        <h2>Opponents</h2>
        <Spectrums />
      </section>
    </div>
  );
};
