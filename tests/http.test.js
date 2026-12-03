import { describe, it, expect } from "vitest";
import { httpError } from "../src/lib/http.js";

describe("httpError", () => {
  it("keeps the server's error text, up to 200 chars", () => {
    const body = "<VOTABLE>\n  <INFO name=\"QUERY_STATUS\" value=\"ERROR\">bad column</INFO>" + "x".repeat(300);
    const err = httpError(400, body);
    expect(err).toBeInstanceOf(Error);
    expect(err.message.startsWith("HTTP 400: <VOTABLE> <INFO")).toBe(true);
    expect(err.message).toContain("bad column");
    expect(err.message.length).toBe("HTTP 400: ".length + 200);
  });
  it("falls back to the status alone when the body is empty", () => {
    expect(httpError(503, "  ").message).toBe("HTTP 503");
    expect(httpError(503, undefined).message).toBe("HTTP 503");
  });
});
