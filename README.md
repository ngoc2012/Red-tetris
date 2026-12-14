# Red Tetris

Multiplayer online Tetris — Node.js + socket.io server, React + Redux client.

## Run

```bash
npm install
npm run build     # bundles the client into dist/
npm run server    # http://0.0.0.0:3004 (see params.js)
```

Join a game with `http://<host>:3004/<room>/<player_name>`
(room and player names: 1–16 letters or digits).
The room is created if it does not exist; the first player in it is the
owner and is the only one who can start / restart the game.
The lobby at `/` lists the rooms, `/history` shows saved scores.

Controls: ← → move, ↑ rotate, ↓ soft drop, Space hard drop.

## Tests

```bash
npm test          # vitest + coverage (thresholds: 70% stmts/funcs/lines, 50% branches)
npm run lint
```

## Architecture

- `src/server` — OOP: `Player`, `Piece`, `Room` (game) classes; `socket.js`
  handles the socket.io protocol; `index.js` serves `index.html` / bundle.
- `src/client/utils/tetris.js` — **pure functions** for the board and pieces
  (collision, rotation, drop, line clear, penalty lines, spectrum).
- `src/client/utils/move_piece.js` — thin side-effect layer: reads the
  Redux store / flyd streams, calls the pure functions, writes results back.
- `src/client/components` — React function components (hooks), no `this`,
  layout with CSS grid / flexbox only.
