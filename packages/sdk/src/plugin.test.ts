import { describe, expect, it } from "vitest";
import {
  actionType,
  gameRegistry,
  HttpError,
  requireNumber,
  type GameDef,
  type TablePlugin,
} from "./index";

const def = {} as GameDef<unknown, unknown>;
const plugin = (id: string): TablePlugin => ({ id, kind: "table", def });

describe("the game registry", () => {
  it("finds plugins by id, and refuses two with one id", () => {
    const games = gameRegistry([plugin("a"), plugin("b")]);
    expect(Object.keys(games)).toEqual(["a", "b"]);
    expect(games.b?.id).toBe("b");
    expect(games.c).toBeUndefined();
    expect(() => gameRegistry([plugin("a"), plugin("a")])).toThrow(
      /two game plugins have the id a/
    );
  });

  it("parses action types and required numbers, or answers 400", () => {
    expect(actionType(["sit", "leave"] as const, { type: "sit" })).toBe("sit");
    expect(() => actionType(["sit"] as const, { type: "cheat" })).toThrow(
      HttpError
    );
    expect(requireNumber(5, "seat")).toBe(5);
    try {
      requireNumber(undefined, "seat");
      expect.unreachable();
    } catch (err) {
      expect(err).toMatchObject({
        statusCode: 400,
        message: "seat is required",
      });
    }
  });
});
