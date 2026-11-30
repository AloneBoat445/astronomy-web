// @ts-check
import { defineConfig } from "astro/config";

// เว็บ static ล้วน (ไม่มี server)
export default defineConfig({
  output: "static",
  site: "https://astronomy-web.pages.dev",
});
