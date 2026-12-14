import { createSlice } from "@reduxjs/toolkit";
import { BUFFER, LENGTH, WIDTH } from "../../common/constants.js";
import { Mode, Gamemode } from "../../common/enums.js";

export const initialState = {
  player: {
    id: "",
    name: "player",
  },
  game_state: {
    room_id: -1,
    owner: { id: null, name: null },
    status: "waiting",
    mode: Mode.SINGLE,
    gamemode: Gamemode.NORMAL,
    level: 0,
    board: Array.from({ length: (LENGTH + BUFFER) * WIDTH }).fill(""),
    score: 0,
    spectrums: {}, // opponents, by socket id
  },
  lobby: {
    rooms: [],
  },
};

const game_stateSlice = createSlice({
  name: "game_state",
  initialState: initialState.game_state,
  reducers: {
    setStatus: (state, action) => {
      state.status = action.payload;
    },
    setMode: (state, action) => {
      state.mode = action.payload;
    },
    setGamemode: (state, action) => {
      state.gamemode = action.payload;
    },
    setLevel: (state, action) => {
      state.level = action.payload;
    },
    setBoard: (state, action) => {
      state.board = action.payload;
    },
    resetBoard: (state) => {
      state.board = initialState.game_state.board;
    },
    setScore: (state, action) => {
      state.score = action.payload;
    },
    setOwner: (state, action) => {
      state.owner = action.payload ?? { id: null, name: null };
    },
    setRoomId: (state, action) => {
      state.room_id = action.payload;
    },
    setSpectrums: (state, action) => {
      state.spectrums = action.payload ?? {};
    },
    updateSpectrum: (state, action) => {
      const { id, name, score, spectrum, penalty } = action.payload;
      state.spectrums[id] = { playerId: name, score, spec: spectrum, penalty };
    },
    removeSpectrum: (state, action) => {
      delete state.spectrums[action.payload];
    },
  },
});

const playerSlice = createSlice({
  name: "player",
  initialState: initialState.player,
  reducers: {
    setId: (state, action) => {
      state.id = action.payload;
    },
    setName: (state, action) => {
      state.name = action.payload;
    },
  },
});

const lobbySlice = createSlice({
  name: "lobby",
  initialState: initialState.lobby,
  reducers: {
    setRooms: (state, action) => {
      state.rooms = action.payload;
    },
  },
});

export const reducer = {
  game_state: game_stateSlice.reducer,
  player: playerSlice.reducer,
  lobby: lobbySlice.reducer,
};

export const {
  setStatus,
  setMode,
  setGamemode,
  setLevel,
  setRoomId,
  setOwner,
  setBoard,
  setScore,
  resetBoard,
  setSpectrums,
  updateSpectrum,
  removeSpectrum,
} = game_stateSlice.actions;
export const { setId, setName } = playerSlice.actions;
export const { setRooms } = lobbySlice.actions;
