// แผนผังเว็บสำหรับระบบค้นหา
const SKIP = ["/404/"];

// ไฟล์หน้า (เช่น "./games/meteor.astro") → ที่อยู่ ("/games/meteor/"); หน้าแบบ [slug] ข้าม (ใส่เองจากเนื้อหา)
export const pagePaths = (files) => files
  .filter((f) => !f.includes("["))
  .map((f) => `/${f.replace(/^\.\//, "").replace(/\.astro$/, "").replace(/(^|\/)index$/, "")}/`.replace(/\/+/g, "/"))
  .filter((p) => !SKIP.includes(p));

export const sitemapXml = (paths, site) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...paths].sort().map((p) => `  <url><loc>${new URL(p, site).href}</loc></url>`).join("\n")}
</urlset>
`;
