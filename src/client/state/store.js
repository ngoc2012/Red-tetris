import { configureStore } from "@reduxjs/toolkit";
import { createLogger } from "redux-logger";

import { reducer } from "./slices.js";
import { createSocket, createSocketMiddleware } from "./socketMiddleware.js";
import { serverEvents } from "./serverEvents.js";
import { storeStateMiddleWare } from "./storeStateMiddleWare.js";

export * from "./slices.js";

export const store = configureStore({
  reducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(
      createSocketMiddleware(createSocket(), () => serverEvents),
      createLogger({ collapsed: true }),
      storeStateMiddleWare
    ),
});
