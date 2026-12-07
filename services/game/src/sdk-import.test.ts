// Checks that Jest loads the workspace SDK (an ES module package of TypeScript
// sources) and that its registry works from the service.
import { describe, expect, it } from "@jest/globals";
import { gameRegistry, HttpError } from "@casino/sdk";

describe("@casino/sdk under Jest", () => {
  it("builds an empty registry", () => {
    expect(Object.keys(gameRegistry([]))).toEqual([]);
  });

  it("keeps the status code on HttpError", () => {
    const error = new HttpError(409, "refused");
    expect(error).toBeInstanceOf(Error);
    expect(error.statusCode).toBe(409);
  });
});
