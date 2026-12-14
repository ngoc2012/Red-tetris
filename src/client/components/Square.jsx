// src/client/components/Square.jsx
import React from 'react';


export const Square = ({ color, blocked, filled, ghost }) => {
  const state = blocked
    ? "blocked"
    : filled
      ? `filled ${color}`
      : ghost
        ? `ghost ${ghost}`
        : "empty";
  return <div className={`cell ${state}`}></div>;
};
