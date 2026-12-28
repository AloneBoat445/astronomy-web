import { getCollection } from "astro:content";
import { pagePaths, sitemapXml } from "../lib/sitemap.js";

export async function GET({ site }) {
  const topics = (await getCollection("topics")).map((t) => `/explore/${t.id}/`);
  const news = (await getCollection("news")).map((n) => `/news/${n.id}/`);
  const pages = pagePaths(Object.keys(import.meta.glob("./**/*.astro")));
  return new Response(sitemapXml([...pages, ...topics, ...news], site), { headers: { "content-type": "application/xml" } });
}
