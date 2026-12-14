import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { emit, request } from "../state/socketMiddleware.js";
import { Board } from "../components/Board.jsx";
import { Info } from "../components/Info.jsx";
import {
  setGamemode, setLevel, setMode, setName, setOwner, setRoomId, setStatus, setSpectrums,
} from "../state/slices.js";
import { reset } from "../engine/reset.js";
import { useParams } from "react-router-dom";
import { NotFound } from "./NotFound.jsx";
import { Help } from "../components/Help.jsx";
import { useGameLoop } from "../hooks/useGameLoop.js";
import { useKeyboard } from "../hooks/useKeyboard.js";


export const Game = () => {
  const { roomid, name } = useParams();
  const [found, setFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const dispatch = useDispatch();
  useKeyboard();
  useGameLoop();

  useEffect(() => {
    dispatch(request("join_room", { room_id: roomid, name })).then((response) => {
      if (response.success) {
        setFound(true);
        dispatch(setName(name));
        dispatch(setRoomId(roomid));
        dispatch(setOwner(response.room.owner));
        dispatch(setStatus(response.room.status));
        dispatch(setGamemode(response.room.gamemode));
        dispatch(setMode(response.room.mode));
        dispatch(setLevel(response.room.level));
      } else {
        setFound(false);
        setError(response.error || "");
      }
      setLoading(false);
    });
    return () => {
      reset();
      dispatch(setSpectrums({}));
      dispatch(emit("leave_room", roomid));
    };
  }, [roomid, name, dispatch]);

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
