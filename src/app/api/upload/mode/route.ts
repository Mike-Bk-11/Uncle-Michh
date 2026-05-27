import { NextResponse } from "next/server";
import { env } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Tells the client which upload flow to use for this deployment. */
export async function GET() {
  return NextResponse.json({ driver: env.STORAGE_DRIVER });
}
