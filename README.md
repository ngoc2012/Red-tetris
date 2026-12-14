# Red Tetris

Multiplayer online Tetris — Node.js + socket.io server, React + Redux client.

## Run

```bash
npm install
npm run build     # bundles the client into dist/
npm run server    # http://0.0.0.0:3004 (see params.js)
```

Join a game with `http://<host>:3004/<room>/<player_name>`
(room and player names: 1–16 letters or digits). The older hash form
`http://<host>:3004/#<room>[<player_name>]` is accepted too and redirects.
The room is created if it does not exist; the first player in it is the
owner and is the only one who can start / restart the game.
The lobby at `/` lists the rooms, `/history` shows saved scores.

Controls: ← → move, ↑ rotate, ↓ soft drop, Space hard drop.

## Tests

```bash
npm run coverage  # tests + coverage (thresholds: 70% stmts/funcs/lines, 50% branches)
npm test          # tests only
npm run lint
```

## Development

```bash
npm run server    # terminal 1: game server on :3004
npm run dev       # terminal 2: Vite dev server on :5173 (proxies socket.io and /api to :3004)
```

Restart `npm run server` after changing anything in `src/server/`.

## Project layout

```
src/
├── common/              shared by client and server
│   ├── constants.js     board size, keys, gravity table
│   ├── enums.js         Status, Gamemode, Mode, PieceState
│   ├── tetrominoes.js   the 7 pieces and their rotations
│   └── scores.js        pure: per-player results from the history
├── server/              Node + Express + socket.io (OOP)
│   ├── index.js         HTTP server: static files, /api/*, SPA fallback
│   ├── socket.js        socket.io protocol (join, start, spectrum, penalty…)
│   ├── rooms.js         rooms/players registry, piece dealing, score saving
│   ├── log.js
│   └── models/          Player, Piece, Game (one room), GamePlayer
└── client/              React + Redux + flyd (no `this`)
    ├── main.jsx         entry point
    ├── App.jsx          routes
    ├── pages/           Lobby, Game, History, NotFound
    ├── components/      Board, Grid, Square, Info, Pieces, Spectrums, Help…
    ├── hooks/           useGameLoop, useGameConnect, useKeyboard, useOwner, useFlyd
    ├── engine/          tetris.js (PURE heap/piece logic), move_piece.js
    │                    (applies it to the store/streams), reset.js, gamepad.js
    └── state/           Redux store, slices, flyd streams, and the socket
                         middleware (the only module that uses socket.io)
public/                  style.css, sounds, favicon (served as-is)
data/history.json        saved games (created at runtime, not committed)
docs/en.subject.pdf
params.js                server host/port
vite.config.js           build, dev proxy and test (coverage) config
```

## Client / server messages

socket.io is fully encapsulated in a Redux middleware
(`src/client/state/socketMiddleware.js`):

- components dispatch `emit(event, ...args)` (fire and forget) or
  `request(event, ...args)` (returns a Promise of the server's reply);
- every server event is dispatched as a `server/<event>` action and handled
  in `src/client/state/serverEvents.js`.

Tests sit next to the code they test (`*.test.js` / `*.test.jsx`).

The heap and piece logic required to be pure lives in
`src/client/engine/tetris.js`: every function takes the board / piece /
position as arguments and returns a new value.
