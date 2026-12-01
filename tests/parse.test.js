import { describe, it, expect } from "vitest";
import { parseApod, parseSbdb, parseExoplanets, parseNeo, parseLaunches } from "../src/lib/parse.js";
import apodImage from "./fixtures/apod-image.json";
import apodVideo from "./fixtures/apod-video.json";
import sbdb from "./fixtures/sbdb.json";
import sbdbPhys from "./fixtures/sbdb-phys.json";
import exoRows from "./fixtures/exoplanets.json";
import neo from "./fixtures/neows.json";
import launches from "./fixtures/launches.json";

describe("parseApod", () => {
  it("parseApod maps an image response", () => {
    expect(parseApod(apodImage)).toEqual({
      date: "2024-10-04",
      title: "Test Nebula",
      mediaType: "image",
      url: "https://apod.nasa.gov/apod/image/2410/test_small.jpg",
      hd: "https://apod.nasa.gov/apod/image/2410/test_big.jpg",
      credit: "NASA",
      explanation: "Fixture text for an image day.",
    });
  });

  it("parseApod handles video without hdurl", () => {
    const r = parseApod(apodVideo);
    expect(r.mediaType).toBe("video");
    expect(r.url).toBe("https://www.youtube.com/embed/abc123?rel=0");
  });

  it("parseApod uses copyright as credit", () => {
    expect(parseApod(apodVideo).credit).toBe("Jane Doe");
  });

  it("parseApod throws on missing url", () => {
    const { url, ...noUrl } = apodImage;
    expect(() => parseApod(noUrl)).toThrow("bad apod");
  });

  it("parseApod prefers the sharper hdurl for images", () => {
    expect(parseApod(apodImage).hd).toBe("https://apod.nasa.gov/apod/image/2410/test_big.jpg");
    expect(parseApod(apodVideo).hd).toBeNull();
  });

  it("parseApod rejects a site logo instead of the real picture", () => {
    const broken = { ...apodImage, title: "NASA Science",
      url: "https://science.nasa.gov/wp-content/themes/nasa-child/assets/images/nasa-logo@2x.png" };
    expect(() => parseApod(broken)).toThrow("bad apod");
    expect(() => parseApod({ ...apodImage, url: broken.url })).toThrow("bad apod");
  });

  it("parseApod removes the trailing 'Tomorrow's picture' note", () => {
    const r = parseApod({ ...apodImage, explanation: "A supermoon.Tomorrow's picture: open space" });
    expect(r.explanation).toBe("A supermoon.");
  });

  it("parseApod throws on missing title or unknown media type", () => {
    expect(() => parseApod({ ...apodImage, title: "" })).toThrow("bad apod");
    expect(() => parseApod({ ...apodImage, media_type: "other" })).toThrow("bad apod");
    expect(() => parseApod(null)).toThrow("bad apod");
  });
});

describe("parseSbdb", () => {
  it("maps name, orbit class and eccentricity", () => {
    expect(parseSbdb(sbdb)).toEqual({
      name: "1I/'Oumuamua (A/2017 U1)", orbitClass: "Hyperbolic Comet", eccentricity: 1.20113, diameterKm: null,
    });
  });
  it("reads diameter from phys_par when present", () => {
    expect(parseSbdb(sbdbPhys).diameterKm).toBe(16.84);
  });
  it("throws on an error response", () => {
    expect(() => parseSbdb({ message: "specified object was not found" })).toThrow("bad sbdb");
  });
});

describe("parseExoplanets", () => {
  it("maps rows and converts parsecs to light-years", () => {
    const [a, b] = parseExoplanets(exoRows);
    expect(a).toEqual({ name: "Test b", hostStar: "Test Star", radiusEarth: 1.07, distanceLy: 4.24 });
    expect(b.radiusEarth).toBeNull();
    expect(b.distanceLy).toBeNull();
  });
  it("throws on non-array or empty input", () => {
    expect(() => parseExoplanets({})).toThrow("bad exoplanets");
    expect(() => parseExoplanets([])).toThrow("bad exoplanets");
  });
});

describe("parseNeo", () => {
  it("flattens all days and sorts by closest approach", () => {
    expect(parseNeo(neo)).toEqual([
      { name: "99942 Apophis (2004 MN4)", diameterMax: 340, missKm: 1200000, hazardous: true, date: "2026-12-01" },
      { name: "(2026 AB1)", diameterMax: 45, missKm: 7400000.5, hazardous: false, date: "2026-12-02" },
    ]);
  });
  it("throws when near_earth_objects is missing", () => {
    expect(() => parseNeo({ error: "x" })).toThrow("bad neo");
  });
});

describe("parseLaunches", () => {
  it("maps name, time and provider in normal and list mode", () => {
    expect(parseLaunches(launches)).toEqual([
      { name: "Test Rocket | Demo Sat", net: "2026-12-05T10:00:00Z", provider: "Test Space" },
      { name: "Other Rocket | Probe", net: "2026-12-09T02:30:00Z", provider: "List Mode Agency" },
    ]);
  });
  it("throws when results are missing (e.g. rate limited)", () => {
    expect(() => parseLaunches({ detail: "Request was throttled." })).toThrow("bad launches");
  });
});
