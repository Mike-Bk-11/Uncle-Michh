import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { runUnlockNotices } from "@/server/notices";

export const runtime = "nodejs";

function authorized(req: NextRequest) {
  const header = req.headers.get("authorization");
  return header === `Bearer ${env.CRON_SECRET}`;
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return new Response("Unauthorized", { status: 401 });
  const result = await runUnlockNotices();
  return NextResponse.json(result);
}
