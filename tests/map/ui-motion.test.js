import { describe, it, expect } from "vitest";
import { cardCloseMs } from "../../src/map/view/ui.js";

describe("cardCloseMs", () => {
  it("animates for 180 ms normally", () => expect(cardCloseMs(false)).toBe(180));
  it("is instant with reduced motion", () => expect(cardCloseMs(true)).toBe(0));
});
