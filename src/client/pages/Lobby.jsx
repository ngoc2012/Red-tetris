// https://reactrouter.com/start/framework/navigating#link
import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { setName } from "../state/slices.js";
import { request } from "../state/socketMiddleware.js";
import { refresh_rooms } from "../state/serverEvents.js";
import { Help } from "../components/Help.jsx";

const DEFAULT_NAME = "player";
const NAME_KEY = "red-tetris-name";
const is_valid_name = (n) => /^[A-Za-z0-9]{1,16}$/.test(n);

const load_name = () => {
  try {
    return window.localStorage.getItem(NAME_KEY);
  } catch {
    return null;
  }
};

const save_name = (n) => {
  try {
    window.localStorage.setItem(NAME_KEY, n);
  } catch {
    /* storage unavailable: the name just won't be remembered */
  }
};

export const Lobby = () => {
  const dispatch = useDispatch();
  const name = useSelector((state) => state.player.name);
  const has_name = name !== DEFAULT_NAME;

  const [draft, setDraft] = useState(has_name ? name : "");
  const [error, setError] = useState("");
  const rooms = useSelector((state) => state.lobby.rooms);
  const input = useRef(null);
  const nav = useNavigate();

  const rename = (new_name) =>
    dispatch(request("rename", { new_name })).then((response) => {
      if (response.success) {
        dispatch(setName(new_name));
        save_name(new_name);
        setDraft(new_name);
        setError("");
      } else {
        setError("That name is not allowed. Use 1–16 letters or digits.");
      }
    });

  useEffect(() => {
    // later changes arrive as "room_update" server events
    refresh_rooms({ dispatch });

    // Remember the name from the last visit
    const saved = load_name();
    if (!has_name && saved && is_valid_name(saved)) rename(saved);
  }, []);

  const submit_name = (e) => {
    e.preventDefault();
    if (!is_valid_name(draft)) {
      setError("Use 1–16 letters or digits, no spaces.");
      input.current?.focus();
      return;
    }
    rename(draft);
  };

  const new_room = () => {
    dispatch(request("new_room")).then((response) => {
      if (response.success) nav(`/${response.room_id}/${name}`);
    });
  };

  const draft_changed = draft !== name;

  return (
    <div className='lobby'>
      <h1 className='wordmark'>Red Tetris</h1>

      <section className='step'>
        <h2>
          <span className='step_number'>1</span>Your name
        </h2>
        <form className='name_form' onSubmit={submit_name}>
          <input
            ref={input}
            type='text'
            aria-label='Your name'
            placeholder='Type your name'
            value={draft}
            maxLength={16}
            autoFocus={!has_name}
            onChange={(e) => {
              setDraft(e.target.value);
              setError("");
            }}
          />
          <button
            type='submit'
            className='button save_name'
            disabled={!draft_changed || draft === ""}
          >
            Save
          </button>
        </form>
        {error ? (
          <p className='error' role='alert'>{error}</p>
        ) : has_name && !draft_changed ? (
          <p className='hint ok'>Others will see you as {name}.</p>
        ) : (
          <p className='hint'>
            {has_name
              ? "Press Enter or Save to change your name."
              : "Pick a name first: it is how other players see you. Letters and digits, up to 16."}
          </p>
        )}
      </section>

      <section className={`step ${has_name ? "" : "locked"}`} aria-disabled={!has_name}>
        <h2>
          <span className='step_number'>2</span>Join a room
        </h2>
        {!has_name && <p className='hint'>Choose your name above to unlock this step.</p>}
        <div className='rooms'>
          {rooms.length === 0 && <p className='empty_note'>No rooms yet. Create one below.</p>}
          {rooms.map((r, i) =>
            r.status == "waiting" && has_name ? (
              <Link key={i} to={`/${r.id}/${name}`} className='waiting'>
                {r.id}
              </Link>
            ) : (
              <Link
                key={i}
                to={`/${r.id}/${name}`}
                onClick={(e) => {
                  e.preventDefault();
                }}
                className={r.status == "waiting" ? "waiting disabled" : "playing"}
                title={r.status == "waiting" ? "Choose your name first" : "Game in progress"}
              >
                {r.id}
              </Link>
            )
          )}
        </div>
        <div className='actions'>
          <button className='button new_room' onClick={new_room} disabled={!has_name}>
            New room
          </button>
          <button className='button history' onClick={() => nav("/history")}>
            History
          </button>
        </div>
      </section>

      <Help variant='lobby' />
    </div>
  );
};
