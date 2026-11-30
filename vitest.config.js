import { defineConfig } from "vitest/config";

// รันเฉพาะไฟล์ในโฟลเดอร์ tests
export default defineConfig({
  test: { include: ["tests/**/*.test.js"] },
});
