// socket.io is fully encapsulated here: no other client module touches it.
//
// Outgoing: components dispatch actions
//   dispatch(emit("leave_room", room))          -> fire and forget
//   dispatch(request("join_room", payload))     -> returns a Promise of the server's reply
// Incoming: every server event is dispatched as { type: "server/<event>", payload }
//   and then handled by the matching function in serverEvents.js.
import { io } from "socket.io-client";

export const EMIT = "socket/emit";
export const REQUEST = "socket/request";
export const SERVER = "server/";

export const emit = (event, ...args) => ({ type: EMIT, event, args });
export const request = (event, ...args) => ({ type: REQUEST, event, args });

export const SERVER_EVENTS = [
  "connect",
  "connected",
  "score_update",
  "room_update",
  "game_prep",
  "game_start",
  "game_over",
  "game_win",
  "next_piece",
  "penalty",
  "level",
  "gamemode",
  "owner",
  "spectrum",
  "player_leave",
];

export const createSocket = (location = window.location) =>
  io(`${location.protocol}//${location.hostname}${location.port ? `:${location.port}` : ""}`, {
    path: "/ws/red/socket.io",
    transports: ["websocket"],
  });

// `handlers` is a map { event: (payload, store) => ... }, or a function returning
// that map. The function form lets store.js and the handlers import each other:
// the map is only looked up when an event actually arrives.
export const createSocketMiddleware = (socket, handlers = {}) => (store) => {
  const handler_for = (event) =>
    (typeof handlers === "function" ? handlers() : handlers)[event];
  const receive = (event) => (payload) => {
    store.dispatch({ type: SERVER + event, payload });
    const handle = handler_for(event);
    if (handle) handle(payload, store);
  };
  SERVER_EVENTS.forEach((event) => {
    socket.on(event, event === "connect" ? () => receive(event)(socket.id) : receive(event));
  });
  // Already connected before the store existed: report it once the store is ready.
  if (socket.connected) queueMicrotask(() => receive("connect")(socket.id));

  return (next) => (action) => {
    if (action.type === EMIT) {
      socket.emit(action.event, ...action.args);
      return undefined;
    }
    if (action.type === REQUEST) {
      return new Promise((resolve) => socket.emit(action.event, ...action.args, resolve));
    }
    return next(action);
  };
};
