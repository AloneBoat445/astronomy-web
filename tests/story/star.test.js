import { describe, it, expect } from "vitest";
import { STARS, LAST, dateAt, flash, fuels, inOneYear, layers, lifeYears, readout, starColor, starSize, years } from "../../src/story/star/life.js";
import { TEXT } from "../../src/story/star/text.js";

const each = Object.entries(STARS);

describe("a life squeezed into one year", () => {
  it("20 Suns: hydrogen until mid November, silicon in the last tenth of a second", () => {
    expect(readout(STARS.neutron, 2).date).toBe("1 Jan to 14 Nov");
    expect(fuels(STARS.neutron).at(-1)).toEqual(["Silicon", "11 days", "0.1 seconds"]);
  });
  it("25 Suns: silicon lasts about a day", () => expect(fuels(STARS.hole).at(-1)[1]).toBe("about 1 day"));
  it("dates cover the whole year", () => expect([dateAt(0), dateAt(0.5), dateAt(1)]).toEqual(["1 Jan", "2 Jul", "31 Dec"]));
  it("formats years and single units", () => {
    expect([years(1e10), years(8.1e6), years(980), years(1), years(0.031)]).toEqual(["10 billion years", "8.1 million years", "980 years", "12 months", "11 days"]);
    expect(inOneYear(1, 31557600)).toBe("1 second");
  });
});

describe("text matches the numbers", () => {
  it("heavy stars are gone more than a thousand times sooner than the Sun", () => {
    for (const id of ["neutron", "hole"]) expect(STARS.sun.hydrogen / STARS[id].hydrogen).toBeGreaterThan(1000);
  });
  it("hydrogen burning is about nine tenths of every life", () => {
    for (const [, k] of each) expect(Math.abs(k.hydrogen / lifeYears(k) - 0.9)).toBeLessThan(0.04);
  });
  it.each(each)("%s has words, a readout and a link for every stage", (id, k) => {
    for (let i = 0; i <= LAST; i++) expect(Object.values(readout(k, i)).every((v) => typeof v === "string" && v)).toBe(true);
    for (let i = 2; i <= LAST; i++) for (const c of "tpq") expect(TEXT[id][c + i]).toBeTruthy();
    expect(TEXT[id].href).toMatch(/^\/(map|explore)\//);
  });
});

describe("the star on screen", () => {
  it.each(each)("%s changes size smoothly, with no jumps", (id, k) => {
    for (let s = 0; s < LAST; s += 0.002) expect(Math.abs(starSize(k, s + 0.002) - starSize(k, s))).toBeLessThan(0.02);
    expect(starSize(k, LAST)).toBe(0);
  });
  it("heavy stars start blue, giants turn red", () => {
    const [r, , b] = starColor(STARS.hole, 2), [R, , B] = starColor(STARS.hole, 3);
    expect(b).toBeGreaterThan(r);
    expect(R).toBeGreaterThan(B);
  });
  it("only heavy stars flash, once, between two stops", () => {
    expect(flash(STARS.sun, 4.77)).toBe(0);
    expect(flash(STARS.hole, 4.77)).toBeCloseTo(0.8);
    expect(flash(STARS.hole, 4) + flash(STARS.hole, 5)).toBeLessThan(0.001);
  });
  it("core layers go from the outside in", () => {
    for (const [, k] of each) { const r = layers(k).map((l) => l[1]); expect([...r].sort((a, b) => b - a)).toEqual(r); }
  });
});
