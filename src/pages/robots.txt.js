export const GET = ({ site }) => new Response(`User-agent: *\nDisallow: /api/\n\nSitemap: ${new URL("sitemap.xml", site).href}\n`);
