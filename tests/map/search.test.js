import { describe, it, expect } from "vitest";
import { DESTINATIONS, findDestination, searchDestinations } from "../../src/map/search.js";
import { PLANETS } from "../../src/map/data/planets.js";
import { VISITORS } from "../../src/map/data/visitors.js";

describe("search", () => {
  it("finds by id and returns null for unknown ids", () => {
    expect(findDestination("mars").name).toBe("Mars");
    expect(findDestination("pluto")).toBeNull();
    expect(findDestination("")).toBeNull();
  });
  it("matches names and aliases, ignoring case and accents", () => {
    expect(searchDestinations("oumuamua")[0].id).toBe("oumuamua");
    expect(searchDestinations("ʻOUMUAMUA")[0].id).toBe("oumuamua");
    expect(searchDestinations("red planet")[0].id).toBe("mars");
    expect(searchDestinations("3i")[0].id).toBe("3i-atlas");
  });
  it("ignores apostrophe variants in queries", () => {
    for (const q of ["'Oumuamua", "\u2019Oumuamua", "\u2018Oumuamua", "\u02BCOumuamua", "1I/'Oumuamua"]) {
      expect(searchDestinations(q)[0]?.id, q).toBe("oumuamua");
    }
  });
  it("ranks prefix matches before substring matches", () => {
    expect(searchDestinations("ur")[0].id).toBe("uranus");
  });
  it("returns everything for an empty query and nothing for junk", () => {
    expect(searchDestinations("   ")).toHaveLength(DESTINATIONS.length);
    expect(searchDestinations("<script>!!")).toEqual([]);
  });
  it("every destination has sources, and planets/visitors join their data", () => {
    for (const d of DESTINATIONS) expect(d.sources.length).toBeGreaterThan(0);
    const pids = PLANETS.map((p) => p.id);
    for (const d of DESTINATIONS.filter((x) => x.kind === "planet")) expect(pids).toContain(d.id);
    for (const p of PLANETS) expect(findDestination(p.id).kind).toBe("planet");
    for (const v of VISITORS) expect(findDestination(v.id).kind).toBe("visitor");
    expect(findDestination("oumuamua").articleSlug).toBe("oumuamua");
    expect(findDestination("oumuamua").liveSource).toBe("sbdb");
  });
});
