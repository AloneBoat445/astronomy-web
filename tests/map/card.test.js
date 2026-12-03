import { describe, it, expect } from "vitest";
import { cardInfo } from "../../src/map/card.js";
import { findDestination, ALL } from "../../src/map/search.js";

const d = new Date(Date.UTC(2026, 11, 3));
const row = (c, key) => c.rows.find((r) => r.key === key);
const find = (id) => findDestination(id, ALL);

describe("cardInfo — stars layer", () => {
  it("system card: type, distance in light-years, temperature, radius, planets", () => {
    const c = cardInfo(find("proxima-centauri"), d);
    expect(c.name).toBe("Proxima Centauri");
    expect(row(c, "spec").value).toBe("M5.5 V");
    expect(row(c, "dist").value).toMatch(/^4\.24 light-years$/);
    expect(row(c, "temp").value).toBe("2,900 K");
    expect(row(c, "radius").value).toBe("0.14 × Sun");
    expect(row(c, "planets").value).toBe("2 known planets");
    expect(c.facts.length).toBeGreaterThan(0);
    expect(c.sources.length).toBeGreaterThan(0);
    expect(c.replay).toBe(false);
  });
  it("pair card shows the companion and average separation", () => {
    const c = cardInfo(find("alpha-centauri"), d);
    expect(row(c, "comp").value).toMatch(/Alpha Centauri B/);
    expect(row(c, "sep").label).toBe("Average separation");
    expect(row(c, "sep").value).toBe("23.3 AU");
    expect(row(c, "planets").value).toBe("None known");
  });
  it("edge star card states the real distance and the edge drawing", () => {
    const c = cardInfo(find("betelgeuse"), d);
    expect(row(c, "dist").value).toBe("548 light-years");
    expect(c.note).toMatch(/drawn at the layer edge/i);
  });
  it("exoplanet card: radius, period, distance from star, host, discovery, note, source", () => {
    const c = cardInfo(find("proxima-cen-b"), d);
    expect(c.type).toBe("Exoplanet");
    expect(row(c, "radius").value).toBe("1.02 × Earth");
    expect(row(c, "period").value).toBe("11.18 days");
    expect(row(c, "orbit").value).toBe("0.0485 AU");
    expect(row(c, "orbit").note).toBeUndefined();
    expect(row(c, "host").value).toBe("Proxima Centauri");
    expect(row(c, "disc").value).toBe("2016 · Radial Velocity");
    expect(c.note).toContain("Position along the orbit is illustrative.");
    expect(c.sources.some((s) => s.url.includes("exoplanetarchive.ipac.caltech.edu/overview/"))).toBe(true);
  });
  it("exoplanet card: unknown radius, Kepler estimate, unknown orbit", () => {
    const host = find("proxima-centauri");
    const base = { ...find("proxima-cen-b") };
    const est = cardInfo({ ...base, planet: { ...base.planet, radiusEarth: null, orbitAu: 0.0483, orbitEstimated: true } }, d);
    expect(row(est, "radius").value).toBe("unknown");
    expect(row(est, "orbit").note).toMatch(/estimated/);
    const unk = cardInfo({ ...base, planet: { ...base.planet, orbitAu: null, periodDays: null } }, d);
    expect(row(unk, "orbit").value).toBe("unknown");
    expect(row(unk, "period").value).toBe("unknown");
    expect(unk.note).toMatch(/illustrative/);
    expect(host.kind).toBe("system");
  });
  it("anchor card and solar cards unchanged", () => {
    const a = cardInfo(find("solar-system"), d);
    expect(row(a, "dist").value).toBe("You are here");
    const s = cardInfo(find("sun"), d);
    expect(s.name).toBe("Sun");
    expect(row(s, "dist").value).toMatch(/AU|km/);
  });
});
