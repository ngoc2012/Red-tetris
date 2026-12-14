import { useSelector } from "react-redux";

// { is_owner, owner_name } for the room the player is in.
export const useOwner = () => {
  const owner = useSelector((state) => state.game_state.owner);
  const my_id = useSelector((state) => state.player.id);
  return {
    is_owner: Boolean(owner && owner.id && owner.id === my_id),
    owner_name: (owner && owner.name) || "the host",
  };
};
