import { piece$, next_pieces$ } from "../state/streams.js";
import { store, resetBoard, setScore } from "../state/store.js";

export const reset = () => {
  store.dispatch(resetBoard());
  store.dispatch(setScore(0));
  next_pieces$([]);
  piece$("");
};
