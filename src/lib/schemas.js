// รูปแบบข้อมูลของบทความ (ตรวจตอน build: ขาดอะไร build จะ fail)
import { z } from "astro/zod";

export const categories = [
  "Black Holes",
  "Galaxies & Structure",
  "Stars",
  "Solar System & Small Bodies",
  "Theories & Dimensions",
];

const text = z.string().trim().min(1);
const media = z.object({
  type: z.enum(["video", "gif"]),
  src: text,
  poster: text,
});
const source = z.object({ label: text, url: z.string().url() });

// ข่าว: ต้องมีวิดีโอหรือ GIF ทุกข่าว
export const newsSchema = z.object({
  title: text,
  date: z.coerce.date(),
  summary: text,
  cover: text,
  credit: text,
  media,
  tags: z.array(z.string()).default([]),
  sources: z.array(source).default([]),
});

// หัวข้อความรู้ในหน้า Explore
export const topicSchema = z.object({
  title: text,
  summary: text,
  category: z.enum(categories),
  cover: text,
  credit: text,
  media: media.optional(),
  order: z.number().default(99),
  sources: z.array(source).default([]),
});
