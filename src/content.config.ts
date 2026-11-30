// คอลเลกชันเนื้อหา: อ่านไฟล์ Markdown ใน src/content
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { newsSchema, topicSchema } from "./lib/schemas.js";

const topics = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/topics" }),
  schema: topicSchema,
});

const news = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/news" }),
  schema: newsSchema,
});

export const collections = { topics, news };
