import { io } from "socket.io-client";
import { setScore, setId } from "./state/store.js";


let socket = io(`${window.location.protocol}//${window.location.hostname}` + (window.location.port ? `:${window.location.port}` : ''), {
  path: '/ws/red/socket.io',
  transports: ['websocket']
});

export const initSocket = (dispatch) => {
  // Our own id identifies us as room owner. Read it from the socket itself so
  // it is right even if the server's "connected" message arrived before this
  // listener was attached, and again after every reconnection.
  if (socket.connected) dispatch(setId(socket.id));
  socket.on("connect", () => dispatch(setId(socket.id)));

  socket.on("connected", ({ id }) => {
    console.log("Now connected to server with id: ", id);
    dispatch(setId(id));
  });

  socket.on("score_update", ({ id, score }) => {
    if (id === socket.id) {
      dispatch(setScore(score));
    }
  });
};

export default socket;
