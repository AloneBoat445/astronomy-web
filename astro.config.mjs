// @ts-check
import { defineConfig } from "astro/config";

// เว็บ static ล้วน (ไม่มี server)
export default defineConfig({
  output: "static",
  // ที่อยู่จริงของเว็บ (ใช้ทำลิงก์ตอนแชร์ และ sitemap) เปลี่ยนโดเมนเมื่อไรแก้ที่นี่ที่เดียว
  site: "https://astronomy-web.boatkonlor445.workers.dev",
});
