import React from "react";

const CONTROLS = [
  ["← →", "Move left / right"],
  ["↑", "Rotate"],
  ["↓", "Soft drop (one step down)"],
  ["Space", "Hard drop (straight to the pile)"],
];

const GAME_RULES = [
  "The first player in the room is the host: only the host can press Start game (and restart it).",
  "Everyone gets the same pieces in the same order.",
  "Clear n lines at once → your opponents get n − 1 unbreakable lines at the bottom.",
  "Opponents shows each player's spectrum: how high every column of their pile is.",
  "Last player standing wins. You can also play solo.",
];

const LOBBY_STEPS = [
  "Type your name and press Enter (letters and digits, max 16). It is remembered for next time.",
  "Click “New room”, or a green room in the list to join it.",
  "Or open the URL /<room>/<your_name> directly, e.g. /myroom/alice — the room is created if it doesn't exist.",
  "Share the room URL with friends (with their own name) to play together.",
];

export const Help = ({ variant = "game" }) => (
  <div className='help'>
    {variant === "lobby" ? (
      <>
        <h3>How to play</h3>
        <ol>
          {LOBBY_STEPS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </>
    ) : (
      <>
        <h3>Controls</h3>
        <div className='controls'>
          {CONTROLS.map(([key, action]) => (
            <React.Fragment key={key}>
              <kbd>{key}</kbd>
              <span>{action}</span>
            </React.Fragment>
          ))}
        </div>
        <p className='touch'>Touch: swipe ← → ↓ to move, swipe ↑ to rotate.</p>
        <h3>Rules</h3>
        <ul>
          {GAME_RULES.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </>
    )}
  </div>
);
