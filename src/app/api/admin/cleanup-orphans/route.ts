import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUncle } from "@/server/authz";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * UNCLE-only: delete MediaAsset rows whose upload never finished
 * (storageKey is empty). These rows are created by /api/upload/presign
 * and only get a real key from /api/upload/finalize; if the browser PUT
 * failed, the row is stranded.
 */
export async function POST() {
  try {
    await requireUncle();
  } catch (e) {
    if (e instanceof Response) return e;
    throw e;
  }

  const result = await prisma.mediaAsset.deleteMany({
    where: { storageKey: "" },
  });
  return NextResponse.json({ deleted: result.count });
}
