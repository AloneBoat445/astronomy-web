import { describe, it, expect } from "vitest";
import { newsSchema, topicSchema, categories } from "../src/lib/schemas.js";

const news = {
  title: "A test story",
  date: "2025-07-01",
  summary: "Short summary.",
  cover: "/media/comet.jpg",
  credit: "Illustration: Astronomy Web",
  media: { type: "video", src: "/media/comet.mp4", poster: "/media/comet.jpg" },
};

const topic = {
  title: "Test topic",
  summary: "Short summary.",
  category: "Black Holes",
  cover: "/media/blackhole.jpg",
  credit: "Render: Astronomy Web",
};

describe("newsSchema", () => {
  it("newsSchema rejects an article without media", () => {
    const { media, ...noMedia } = news;
    expect(newsSchema.safeParse(noMedia).success).toBe(false);
  });

  it("newsSchema accepts video with poster", () => {
    const r = newsSchema.safeParse(news);
    expect(r.success).toBe(true);
    expect(r.data.date).toBeInstanceOf(Date);
  });

  it("newsSchema rejects media without poster or with an unknown type", () => {
    expect(newsSchema.safeParse({ ...news, media: { type: "video", src: "/a.mp4" } }).success).toBe(false);
    expect(newsSchema.safeParse({ ...news, media: { ...news.media, type: "audio" } }).success).toBe(false);
  });

  it("newsSchema rejects an empty credit", () => {
    expect(newsSchema.safeParse({ ...news, credit: "" }).success).toBe(false);
  });
});

describe("topicSchema", () => {
  it("topicSchema rejects missing credit", () => {
    const { credit, ...noCredit } = topic;
    expect(topicSchema.safeParse(noCredit).success).toBe(false);
  });

  it("topicSchema only allows the five categories", () => {
    expect(categories).toEqual([
      "Black Holes", "Galaxies & Structure", "Stars", "Solar System & Small Bodies", "Theories & Dimensions",
    ]);
    expect(topicSchema.safeParse({ ...topic, category: "Food" }).success).toBe(false);
  });
});
