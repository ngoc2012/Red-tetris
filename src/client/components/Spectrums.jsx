// src/client/components/Spectrums.jsx
import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { request } from "../state/socketMiddleware.js";
import { setSpectrums } from "../state/slices.js";
import { Spectrum } from "./Spectrum";

export const Spectrums = () => {
  const dispatch = useDispatch();
  const spectrums = useSelector((state) => state.game_state.spectrums);

  // Opponents already in the room; later changes arrive as server events.
  useEffect(() => {
    dispatch(request("spectrums")).then((response) => {
      if (response != null) dispatch(setSpectrums(response));
    });
  }, [dispatch]);

  return (
    <div className='spectrum_list'>
      {Object.keys(spectrums).length === 0 && (
        <p className='empty_note'>Nobody else here yet. Friends join with the same room in the URL.</p>
      )}
      {Object.keys(spectrums).map((s) => (
        <Spectrum key={s} info={spectrums[s]} />
      ))}
    </div>
  );
};
