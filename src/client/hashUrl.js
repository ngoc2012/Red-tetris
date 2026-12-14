// Older versions of the subject use hash URLs: http://host:port/#<room>[<player_name>]
// The current one uses http://host:port/<room>/<player_name>.
// Both are accepted: a hash URL is turned into the path form (see useHashUrl).

const HASH_URL = /^#([^[\]/]+)\[([^[\]/]+)\]$/;

// "#room[alice]" -> "/room/alice", anything else -> null (pure)
export const hash_to_path = (hash) => {
  const m = HASH_URL.exec(decodeURIComponent(hash || ""));
  return m ? `/${m[1]}/${m[2]}` : null;
};
