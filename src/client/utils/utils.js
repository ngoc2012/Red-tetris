import { piece$, next_pieces$ } from "../streams.js";
import { store, resetBoard, setScore } from "../store.js";

export const reset = () => {
  store.dispatch(resetBoard());
  store.dispatch(setScore(0));
  next_pieces$([]);
  piece$("");
};
