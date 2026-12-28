import { describe, it, expect } from "vitest";
import { cardInfo } from "../../src/map/card.js";
import { findDestination, ALL as LIVE } from "../../src/map/search.js";
import { DESTINATIONS } from "../../src/map/data/destinations.js";
import { STARS } from "../../src/map/data/stars.js";
import { mergeSystems, starDestinations } from "../../src/map/stars.js";
import { parseExoplanets } from "../../src/lib/parse.js";
import proximaB from "../fixtures/exo-proxima-b.json";

// ข้อมูลคงที่จาก fixture (ไม่พึ่งไฟล์ที่บอตเขียนทับรายวัน)
const rows = [proximaB, { ...proximaB, pl_name: "Proxima Cen d", pl_rade: 0.692, pl_orbsmax: 0.02881, pl_orbper: 5.12338, disc_year: 2025 }];
const ALL = [...DESTINATIONS, ...starDestinations(mergeSystems(STARS, parseExoplanets(rows)))];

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

describe("cardInfo — live archive file (shape only)", () => {
  it("every exoplanet card has well-formed rows", () => {
    const planets = LIVE.filter((x) => x.kind === "exoplanet");
    expect(planets.length).toBeGreaterThan(0);
    for (const p of planets) {
      const c = cardInfo(p, d);
      expect(row(c, "radius").value, p.id).toMatch(/^\d[\d.,]* × Earth$|^unknown$/);
      expect(row(c, "period").value, p.id).toMatch(/^\d[\d.,]* days$|^unknown$/);
      expect(row(c, "orbit").value, p.id).toMatch(/^\d[\d.,]* AU$|^unknown$/);
    }
  });
});

describe("cardInfo — galaxy layer", () => {
  it("shows distance from the Sun in light-years with the kpc note and sources", () => {
    const c = cardInfo(findDestination("sgr-a-star", LIVE), d);
    expect(c.name).toBe("Sagittarius A*");
    expect(row(c, "dist").label).toBe("Distance from the Sun");
    expect(row(c, "dist").value).toBe("26,700 light-years");
    expect(row(c, "dist").note).toBe("8.178 kpc");
    expect(c.sources.some((s) => s.url.includes("1904.05721"))).toBe(true);
    expect(c.facts.length).toBeGreaterThan(1);
    expect(c.replay).toBe(false);
    expect(c.readMore).toBe("/explore/falling-into-a-black-hole/");
  });
  it("Sagittarius A* card: mass (GRAVITY), EHT 2022 image, illustrative orbits note", () => {
    const c = cardInfo(findDestination("sgr-a-star", LIVE), d);
    expect(c.facts.some((f) => /4\.15 million/.test(f) && /Suns?/.test(f))).toBe(true);
    expect(c.facts.some((f) => /Event Horizon Telescope/.test(f) && /2022/.test(f))).toBe(true);
    expect(c.sources.some((s) => /GRAVITY/.test(s.label) && /mass/i.test(s.label))).toBe(true);
    expect(c.sources.some((s) => /Event Horizon Telescope/.test(s.label) && /^https:\/\/eventhorizontelescope\.org\//.test(s.url))).toBe(true);
    expect(c.note).toBe("Star orbits are illustrative.");
  });
  it("other galaxy cards keep their notes", () => {
    expect(cardInfo(findDestination("lmc", LIVE), d).note).toBeNull();
  });
  it("Magellanic Clouds show their distances", () => {
    expect(row(cardInfo(findDestination("lmc", LIVE), d), "dist").value).toBe("162,000 light-years");
    expect(row(cardInfo(findDestination("smc", LIVE), d), "dist").note).toBe("62.44 kpc");
  });
  it("the Orion Arm card says the Sun is inside it and the arms are illustrative", () => {
    const c = cardInfo(findDestination("orion-arm", LIVE), d);
    expect(row(c, "dist").value).toMatch(/Sun lies (in|inside) it/);
    expect(c.note).toMatch(/illustrat/i);
    expect(c.sources.length).toBeGreaterThan(0);
  });
});
