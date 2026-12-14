import { expect, describe, it } from 'vitest'
import { Player, check_name } from "./Player.js";

describe('Player', () => {
  it("should initialize with the correct name and room", () => {
    const player = new Player("Bob", "game_room");
    expect(player.name).toBe("Bob");
    expect(player.room).toBe("game_room");
  });

  it("should rename the player with a valid name", () => {
    const player = new Player("Bob");
    const result = player.rename("Charlie");
    expect(result).toBe(true);
    expect(player.name).toBe("Charlie");
  });

  it("should not rename the player with an invalid name", () => {
    const player = new Player("Bob");
    const result = player.rename("Ch@rlie!");
    expect(result).toBe(false);
    expect(player.name).toBe("Bob");
  });
  
  it("check_name should validate names correctly", () => {
    const validNames = ["Alice", "Bob123", "charlie"];
    const invalidNames = ["", "D@ve", "Eve!", "Frank#", "Gina$"];

    validNames.forEach(name => {
      const player = new Player("Test");
      expect(player.rename(name)).toBe(true);
    });

    invalidNames.forEach(name => {
      const player = new Player("Test");
      expect(player.rename(name)).toBe(false);
    });
  });
  
  it("check_name rejects non-strings, empty and too-long names", () => {
    expect(check_name(undefined)).toBe(false);
    expect(check_name("")).toBe(false);
    expect(check_name("a".repeat(17))).toBe(false);
    expect(check_name("a".repeat(16))).toBe(true);
  });
});
