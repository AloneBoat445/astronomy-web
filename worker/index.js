// ทางเข้าของ Cloudflare Worker: /api/scores ไปที่ตารางคะแนน ที่เหลือคือไฟล์เว็บใน dist
import { handleScores } from "./scores.js";

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/scores" || pathname.startsWith("/api/scores/")) {
      try {
        return await handleScores(request, env.DB);
      } catch (err) {
        console.error("scores:", err);
        return Response.json({ error: "server" }, { status: 500 });
      }
    }
    if (pathname.startsWith("/api/")) return Response.json({ error: "not found" }, { status: 404 });
    return env.ASSETS.fetch(request);
  },
};
