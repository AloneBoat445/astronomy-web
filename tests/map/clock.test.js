import { describe, it, expect } from "vitest";
import { RATES, RATE_LABELS, createClock, tick, setRate, toNow, replay } from "../../src/map/clock.js";

const now = new Date("2026-12-01T00:00:00Z");
const day = (c) => c.date.toISOString().slice(0, 10);

describe("clock", () => {
  it("does not move when paused", () => expect(tick(createClock(now), 1000).date).toEqual(now));
  it("advances by rate days per second", () => {
    const c = tick(setRate(createClock(now), 30), 2000);
    expect(day(c)).toBe("2027-01-30");
  });
  it("clamps at 2050 and pauses", () => {
    const c = tick(setRate(createClock(new Date("2050-12-20")), 365), 1000);
    expect(day(c)).toBe("2050-12-31");
    expect(c.rate).toBe(0);
  });
  it("replays a flyby from before perihelion and stops after it", () => {
    const v = { tp: "2017-09-09T12:00:00Z" };
    let c = replay(createClock(now), v);
    expect(c.date < new Date(v.tp)).toBe(true);
    expect(c.rate).toBe(30);
    for (let i = 0; i < 20; i++) c = tick(c, 1000);
    expect(c.rate).toBe(0);
    expect(c.date <= new Date(new Date(v.tp).getTime() + 241 * 864e5)).toBe(true);
  });
  it("replay stops exactly at tp + 240 days", () => {
    const v = { tp: "2017-09-09T12:00:00Z" };
    const c = tick(replay(createClock(now), v), 60000);
    expect(c.date.getTime()).toBe(new Date(v.tp).getTime() + 240 * 864e5);
  });
  it("toNow resets date and pauses", () => {
    const c = toNow(setRate(createClock(new Date("2017-01-01")), 30), now);
    expect(c).toEqual({ date: now, rate: 0, stopAt: null });
  });
  it("manual rate during replay clears stopAt", () => {
    const c = setRate(replay(createClock(now), { tp: "2017-09-09T12:00:00Z" }), 365);
    expect(c.stopAt).toBeNull();
    expect(c.rate).toBe(365);
  });
  it("pausing a replay also clears stopAt", () => {
    expect(setRate(replay(createClock(now), { tp: "2017-09-09T12:00:00Z" }), 0).stopAt).toBeNull();
  });
  it("ignores negative or non-finite dt", () => {
    const c = setRate(createClock(now), 30);
    expect(tick(c, -5)).toBe(c);
    expect(tick(c, NaN)).toBe(c);
    expect(tick(c, Infinity)).toBe(c);
  });
  it("clamps createClock and replay at the lower limit", () => {
    expect(day(createClock(new Date("1700-01-01Z")))).toBe("1800-01-01");
    const r = replay(createClock(now), { tp: "1800-02-01T00:00:00Z" });
    expect(day(r)).toBe("1800-01-01");
  });
  it("is immutable", () => {
    const c = createClock(now);
    const d = tick(setRate(c, 30), 1000);
    expect(c.rate).toBe(0);
    expect(c.date).toEqual(now);
    expect(d).not.toBe(c);
  });
  it("labels match rates", () => {
    expect(RATES).toEqual([0, 1, 30, 365]);
    expect(RATE_LABELS).toEqual(["Pause", "1 day/s", "1 month/s", "1 year/s"]);
  });
});
