import { describe, it, expect } from "vitest";
import { DESTINATIONS, ALL, STAR_DESTS, GALAXY_DESTS, GROUP_DESTS, COSMOS_DESTS, findDestination, searchDestinations } from "../../src/map/search.js";
import { PLANETS } from "../../src/map/data/planets.js";
import { VISITORS } from "../../src/map/data/visitors.js";

describe("search", () => {
  it("finds by id and returns null for unknown ids", () => {
    expect(findDestination("mars").name).toBe("Mars");
    expect(findDestination("planet-nine")).toBeNull();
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

describe("search — nearby stars", () => {
  const top = (q) => searchDestinations(q, ALL)[0]?.id;
  it("finds stars, archive names and planets", () => {
    expect(top("proxima")).toBe("proxima-centauri");
    expect(top("GJ 887")).toBe("lacaille-9352");
    expect(top("Proxima Cen b")).toBe("proxima-cen-b");
    expect(top("proxima centauri b")).toBe("proxima-cen-b");
    expect(top("alpha centauri")).toBe("alpha-centauri");
    expect(top("barnard")).toBe("barnards-star");
    expect(top("sirius")).toBe("sirius");
  });
  it("solar results still rank first", () => {
    expect(top("sun")).toBe("sun");
    expect(top("mars")).toBe("mars");
    expect(searchDestinations("sun")[0].id).toBe("sun");
  });
  it("ids are unique across layers and every star destination is findable", () => {
    const ids = ALL.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ALL).toHaveLength(DESTINATIONS.length + STAR_DESTS.length + GALAXY_DESTS.length + GROUP_DESTS.length + COSMOS_DESTS.length);
    expect(findDestination("proxima-cen-b")).toBeNull(); // ค่าเริ่มต้นยังเป็นชั้นสุริยะ
    expect(findDestination("proxima-cen-b", ALL).kind).toBe("exoplanet");
    for (const d of ALL) expect(d.sources.length, d.id).toBeGreaterThan(0);
  });
  it("ALL includes the Milky Way destinations, searchable by name and alias", () => {
    expect(GALAXY_DESTS.length).toBeGreaterThan(60);
    expect(searchDestinations("M8", ALL)[0].id).toBe("lagoon-nebula");
    expect(searchDestinations("dark matter", ALL)[0].id).toBe("dark-matter-halo");
    for (const g of GALAXY_DESTS) expect(ALL).toContain(g);
    expect(findDestination("lmc", ALL).name).toBe("Large Magellanic Cloud");
    expect(searchDestinations("omega cen", ALL)[0].id).toBe("omega-centauri");
    expect(searchDestinations("sagittarius a", ALL)[0].id).toBe("sgr-a-star");
    expect(findDestination("lmc")).toBeNull(); // ค่าเริ่มต้นยังเป็นชั้นสุริยะ
  });
});
