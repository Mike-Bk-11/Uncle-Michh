import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { canAccessCapsuleId } from "@/server/authz";
import { effectiveUnlockDate, isUnlocked } from "@/server/locks";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const letter = await prisma.letter.findUnique({
    where: { id },
    include: { capsule: true },
  });
  if (!letter) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let user;
  try {
    user = await canAccessCapsuleId(letter.capsuleId);
  } catch (e) {
    if (e instanceof Response) return e;
    throw e;
  }

  const eff = effectiveUnlockDate(letter, letter.capsule);
  const unlocked = isUnlocked(letter, letter.capsule);

  // UNCLE may always read body; CHILD must wait.
  const bodyMd = user.role === "UNCLE" || unlocked ? letter.bodyMd : null;

  return NextResponse.json({
    id: letter.id,
    title: letter.title,
    unlockAt: letter.unlockAt,
    unlockAtAge: letter.unlockAtAge,
    effectiveUnlock: eff,
    unlocked,
    bodyMd,
  });
}

const patchSchema = z.object({
  title: z.string().min(1).optional(),
  bodyMd: z.string().optional(),
  unlockAt: z.string().datetime().nullable().optional(),
  unlockAtAge: z.number().int().min(0).max(120).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const letter = await prisma.letter.findUnique({ where: { id } });
  if (!letter) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    const user = await canAccessCapsuleId(letter.capsuleId);
    if (user.role !== "UNCLE") return new Response("Forbidden", { status: 403 });
  } catch (e) {
    if (e instanceof Response) return e;
    throw e;
  }
  const body = patchSchema.parse(await req.json());
  const updated = await prisma.letter.update({
    where: { id },
    data: {
      ...body,
      unlockAt: body.unlockAt === undefined ? undefined : body.unlockAt ? new Date(body.unlockAt) : null,
    },
  });
  return NextResponse.json({ id: updated.id });
}
