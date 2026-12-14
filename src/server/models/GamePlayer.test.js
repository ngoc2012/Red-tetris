import { expect, describe, it } from 'vitest'
import { GamePlayer } from "./GamePlayer.js";

describe("GamePlayer", () => {
  it("should initialize with the correct name and default properties", () => {
    const player = new GamePlayer("Alice");
    expect(player.name).toBe("Alice");
    expect(player.playing).toBe(false);
    expect(player.penalty).toBe(0);
    expect(player.score).toBe(0);
  });
});