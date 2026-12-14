// Test helpers (not shipped, excluded from coverage).
import { vi } from "vitest";
import { configureStore } from "@reduxjs/toolkit";
import { reducer, initialState } from "./state/slices.js";
import { createSocketMiddleware } from "./state/socketMiddleware.js";

// A socket.io client stand-in.
// replies: { event: value | (...args) => value } answers request() calls.
// receive(event, payload) simulates a server event.
export const makeFakeSocket = (replies = {}) => {
  const listeners = {};
  const socket = {
    id: "me",
    connected: false,
    on: vi.fn((event, cb) => {
      listeners[event] = cb;
    }),
    emit: vi.fn((event, ...args) => {
      const ack = args[args.length - 1];
      if (typeof ack !== "function" || !(event in replies)) return;
      const reply = replies[event];
      ack(typeof reply === "function" ? reply(...args.slice(0, -1)) : reply);
    }),
    receive: (event, payload) => listeners[event] && listeners[event](payload),
  };
  return socket;
};

// The real reducers and socket middleware, wired to a fake socket.
export const makeTestStore = ({ state = {}, socket = makeFakeSocket(), handlers = {} } = {}) => {
  const preloadedState = Object.fromEntries(
    Object.entries(initialState).map(([slice, values]) => [slice, { ...values, ...state[slice] }])
  );
  const store = configureStore({
    reducer,
    preloadedState,
    middleware: (getDefault) =>
      getDefault({ serializableCheck: false, immutableCheck: false }).concat(
        createSocketMiddleware(socket, handlers)
      ),
  });
  return { store, socket };
};
