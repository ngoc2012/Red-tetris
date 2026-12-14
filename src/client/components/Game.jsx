import { useEffect, useState } from "react";
import socket from "../socket";
import { Board } from "./Board.jsx";
import { Info } from "./Info.jsx";
import { setGamemode, setLevel, setMode, setName, setOwner, setRoomId, setStatus } from "../store.js";
import { reset } from "../utils/utils.js";
import { useParams } from "react-router-dom";
import { NotFound } from "./NotFound.jsx";
import { Help } from "./Help.jsx";
import { useGameConnect } from "./GameConnect.jsx";
import { useGameLoop } from "./GameLoop.jsx";
import { useKeyboard } from "./Keyboard.jsx";
import { store } from "../store.js";


export const Game = () => {
  const { roomid, name } = useParams();
  const [found, setFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useGameConnect();
  useKeyboard();
  useGameLoop();

  useEffect(() => {
    socket.emit("join_room", { room_id: roomid, name }, (response) => {
      if (response.success) {
        setFound(true);
        store.dispatch(setName(name));
        store.dispatch(setRoomId(roomid));
        store.dispatch(setOwner(response.room.owner));
        store.dispatch(setStatus(response.room.status));
        store.dispatch(setGamemode(response.room.gamemode));
        store.dispatch(setMode(response.room.mode));
        store.dispatch(setLevel(response.room.level));
      } else {
        setFound(false);
        setError(response.error || "");
      }
      setLoading(false);
    });
    return () => {
      reset();
      socket.emit("leave_room", roomid);
    };
  }, [roomid, name]);

  return loading ? <h1>Loading</h1> : (found ? (
    <div className='main'>
      <Board />
      <Info />
      <Help />
    </div>
  ) : (
    <>
      {error && <h2 className='error'>{error}</h2>}
      <NotFound />
    </>
  ));
};
