import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { basename$ } from "../state/streams";
import { player_stats } from "../../common/scores.js";

const GAME_COLUMNS = ["#", "Time", "Room", "Name", "Score", "Result"];
const PLAYER_COLUMNS = ["Player", "Best", "Games", "Wins"];

const RESULT_TEXT = { game_win: "Won", game_over: "Topped out" };

const Grid = ({ columns, rows }) => (
  <div role="grid" className="score_grid" style={{ "--cols": columns.length }}>
    {columns.map((col) => (
      <div key={col} role="columnheader">
        {col}
      </div>
    ))}
    {rows.flatMap((row, r) =>
      row.map((value, c) => (
        <div key={`${r}-${c}`} role="gridcell">
          {value}
        </div>
      ))
    )}
  </div>
);

export const History = () => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(basename$() + "api/history")
      .then((response) => response.json())
      .then((data) => {
        setHistory(data);
        setLoading(false);
      })
      .catch((error) => {
        console.error("Error fetching history data:", error);
        setLoading(false);
      });
  }, []);

  const players = player_stats(history);

  return (
    <div className="history">
      <Link to="/" className="back">
        Back to lobby
      </Link>
      <h2>History</h2>
      {loading ? (
        <p>Loading...</p>
      ) : history.length > 0 ? (
        <>
          <section>
            <h3>Best score per player</h3>
            <Grid
              columns={PLAYER_COLUMNS}
              rows={players.map((p) => [p.name, p.best, p.games, p.wins])}
            />
          </section>
          <section>
            <h3>All games</h3>
            <div className="scroll">
              <Grid
                columns={GAME_COLUMNS}
                rows={history.map((item, index) => [
                  index + 1,
                  item.time,
                  item.room,
                  item.name,
                  item.score,
                  RESULT_TEXT[item.result] ?? item.result,
                ])}
              />
            </div>
          </section>
        </>
      ) : (
        <p>No history available.</p>
      )}
    </div>
  );
};
