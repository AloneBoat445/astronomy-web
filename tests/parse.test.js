import { describe, it, expect } from "vitest";
import { parseApod } from "../src/lib/parse.js";
import apodImage from "./fixtures/apod-image.json";
import apodVideo from "./fixtures/apod-video.json";

describe("parseApod", () => {
  it("parseApod maps an image response", () => {
    expect(parseApod(apodImage)).toEqual({
      date: "2024-10-04",
      title: "Test Nebula",
      mediaType: "image",
      url: "https://apod.nasa.gov/apod/image/2410/test_small.jpg",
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

  it("parseApod throws on missing title or unknown media type", () => {
    expect(() => parseApod({ ...apodImage, title: "" })).toThrow("bad apod");
    expect(() => parseApod({ ...apodImage, media_type: "other" })).toThrow("bad apod");
    expect(() => parseApod(null)).toThrow("bad apod");
  });
});
