import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { hash_to_path } from "../hashUrl.js";

// Opening /#room[name] (on load, or by editing the hash) goes to /room/name.
export const useHashUrl = () => {
  const navigate = useNavigate();
  useEffect(() => {
    const follow = () => {
      const path = hash_to_path(window.location.hash);
      if (path) navigate(path, { replace: true });
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [navigate]);
};
