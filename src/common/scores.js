// Pure helpers turning the saved game history into per-player results.
// Shared by the server (/api/players/:name) and the client (History page).

const empty_stats = (name) => ({ name, best: 0, games: 0, wins: 0, total: 0 });

const add_game = (stats, game) => ({
  ...stats,
  best: Math.max(stats.best, game.score),
  games: stats.games + 1,
  wins: stats.wins + (game.result === "game_win" ? 1 : 0),
  total: stats.total + game.score,
});

// [{ name, best, games, wins, total }] sorted by best score, then by name.
export const player_stats = (history) =>
  Object.values(
    history.reduce(
      (acc, game) => ({
        ...acc,
        [game.name]: add_game(acc[game.name] ?? empty_stats(game.name), game),
      }),
      {}
    )
  ).sort((a, b) => b.best - a.best || a.name.localeCompare(b.name));

export const stats_for = (history, name) =>
  history
    .filter((game) => game.name === name)
    .reduce(add_game, empty_stats(name));
