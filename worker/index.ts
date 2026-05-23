/**
 * Self-host worker: polls every hour and runs the same handlers Vercel Cron
 * would invoke. Run as a separate service alongside `next start`.
 *
 *   npm run worker
 */
import cron from "node-cron";
import { runUnlockNotices } from "../src/server/notices";

console.log("[worker] starting");

cron.schedule("0 13 * * *", async () => {
  try {
    const r = await runUnlockNotices();
    console.log(`[worker] unlock-notices sent=${r.sent}`);
  } catch (e) {
    console.error("[worker] unlock-notices error", e);
  }
});

// Keep the process alive
setInterval(() => undefined, 1 << 30);
