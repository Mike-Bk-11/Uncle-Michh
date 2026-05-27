"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import {
  requireUncle,
  requireCapsuleContributor,
} from "@/server/authz";
import { storage } from "@/server/storage";

function parseAssetIds(raw: string): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === "string");
    }
  } catch {
    // ignore malformed input
  }
  return [];
}

async function filterOwnedAssetIds(capsuleId: string, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const owned = await prisma.mediaAsset.findMany({
    where: { id: { in: ids }, capsuleId },
    select: { id: true },
  });
  const ownedSet = new Set(owned.map((a) => a.id));
  return ids.filter((id) => ownedSet.has(id));
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

export async function createCapsule(formData: FormData) {
  await requireUncle();
  const childName = String(formData.get("childName") ?? "").trim();
  const dob = String(formData.get("dob") ?? "");
  const childEmail = String(formData.get("childEmail") ?? "").trim().toLowerCase();
  const childPassword = String(formData.get("childPassword") ?? "");
  if (!childName || !dob) throw new Error("Missing childName or dob");

  let slug = slugify(childName);
  let suffix = 0;
  while (await prisma.capsule.findUnique({ where: { slug } })) {
    suffix += 1;
    slug = `${slugify(childName)}-${suffix}`;
  }

  const capsule = await prisma.capsule.create({
    data: { slug, childName, dob: new Date(dob) },
  });

  if (childEmail && childPassword) {
    const passwordHash = await bcrypt.hash(childPassword, 10);
    const childUser = await prisma.user.create({
      data: {
        email: childEmail,
        passwordHash,
        role: "CHILD",
      },
    });
    await prisma.capsuleMember.create({
      data: {
        userId: childUser.id,
        capsuleId: capsule.id,
        role: "CHILD",
      },
    });
  }

  revalidatePath("/admin");
  redirect(`/admin/capsule/${capsule.id}`);
}

export async function createMemory(formData: FormData) {
  const capsuleId = String(formData.get("capsuleId") ?? "");
  if (!capsuleId) throw new Error("Missing capsuleId");
  await requireCapsuleContributor(capsuleId);
  const title = String(formData.get("title") ?? "");
  const occurredOn = String(formData.get("occurredOn") ?? "");
  const bodyMd = String(formData.get("bodyMd") ?? "");
  if (!title || !occurredOn) throw new Error("Missing fields");

  // Optional: JSON array of MediaAsset ids to attach in order.
  const requested = parseAssetIds(String(formData.get("assetIds") ?? ""));
  const assetIds = await filterOwnedAssetIds(capsuleId, requested);

  await prisma.memory.create({
    data: {
      capsuleId,
      title,
      bodyMd,
      occurredOn: new Date(occurredOn),
      assets: {
        create: assetIds.map((assetId, order) => ({ assetId, order })),
      },
    },
  });
  revalidatePath(`/admin/capsule/${capsuleId}`);
  const cap = await prisma.capsule.findUnique({
    where: { id: capsuleId },
    select: { slug: true },
  });
  if (cap) {
    revalidatePath(`/c/${cap.slug}`);
    revalidatePath(`/c/${cap.slug}/timeline`);
    revalidatePath(`/c/${cap.slug}/contribute`);
  }
}

export async function updateMemory(formData: FormData) {
  await requireUncle();
  const id = String(formData.get("id") ?? "");
  const title = String(formData.get("title") ?? "");
  const occurredOn = String(formData.get("occurredOn") ?? "");
  const bodyMd = String(formData.get("bodyMd") ?? "");
  if (!id || !title || !occurredOn) throw new Error("Missing fields");

  const memory = await prisma.memory.findUnique({
    where: { id },
    select: { capsuleId: true, capsule: { select: { slug: true } } },
  });
  if (!memory) throw new Error("Memory not found");

  const requested = parseAssetIds(String(formData.get("assetIds") ?? ""));
  const assetIds = await filterOwnedAssetIds(memory.capsuleId, requested);

  await prisma.$transaction([
    prisma.memoryAsset.deleteMany({ where: { memoryId: id } }),
    prisma.memory.update({
      where: { id },
      data: {
        title,
        bodyMd,
        occurredOn: new Date(occurredOn),
        assets: {
          create: assetIds.map((assetId, order) => ({ assetId, order })),
        },
      },
    }),
  ]);

  revalidatePath(`/admin/capsule/${memory.capsuleId}`);
  revalidatePath(`/c/${memory.capsule.slug}/timeline`);
}

export async function deleteMemory(formData: FormData) {
  await requireUncle();
  const id = String(formData.get("id") ?? "");
  if (!id) throw new Error("Missing id");
  const memory = await prisma.memory.findUnique({
    where: { id },
    select: { capsuleId: true, capsule: { select: { slug: true } } },
  });
  if (!memory) return;
  await prisma.memory.delete({ where: { id } });
  revalidatePath(`/admin/capsule/${memory.capsuleId}`);
  revalidatePath(`/c/${memory.capsule.slug}/timeline`);
}

export async function createLetter(formData: FormData) {
  await requireUncle();
  const capsuleId = String(formData.get("capsuleId") ?? "");
  const title = String(formData.get("title") ?? "");
  const bodyMd = String(formData.get("bodyMd") ?? "");
  const unlockAt = String(formData.get("unlockAt") ?? "");
  const unlockAtAge = String(formData.get("unlockAtAge") ?? "");
  if (!capsuleId || !title) throw new Error("Missing fields");
  if (!unlockAt && !unlockAtAge) throw new Error("Set a date or an age");
  await prisma.letter.create({
    data: {
      capsuleId,
      title,
      bodyMd,
      unlockAt: unlockAt ? new Date(unlockAt) : null,
      unlockAtAge: unlockAtAge ? parseInt(unlockAtAge, 10) : null,
    },
  });
  revalidatePath(`/admin/capsule/${capsuleId}`);
}

export async function updateLetter(formData: FormData) {
  await requireUncle();
  const id = String(formData.get("id") ?? "");
  const title = String(formData.get("title") ?? "");
  const bodyMd = String(formData.get("bodyMd") ?? "");
  const unlockAt = String(formData.get("unlockAt") ?? "");
  const unlockAtAge = String(formData.get("unlockAtAge") ?? "");
  if (!id || !title) throw new Error("Missing fields");
  if (!unlockAt && !unlockAtAge) throw new Error("Set a date or an age");
  const letter = await prisma.letter.findUnique({
    where: { id },
    select: { capsuleId: true },
  });
  if (!letter) throw new Error("Letter not found");
  await prisma.letter.update({
    where: { id },
    data: {
      title,
      bodyMd,
      unlockAt: unlockAt ? new Date(unlockAt) : null,
      unlockAtAge: unlockAtAge ? parseInt(unlockAtAge, 10) : null,
    },
  });
  revalidatePath(`/admin/capsule/${letter.capsuleId}`);
}

export async function deleteLetter(formData: FormData) {
  await requireUncle();
  const id = String(formData.get("id") ?? "");
  if (!id) throw new Error("Missing id");
  const letter = await prisma.letter.findUnique({
    where: { id },
    select: { capsuleId: true },
  });
  if (!letter) return;
  await prisma.letter.delete({ where: { id } });
  revalidatePath(`/admin/capsule/${letter.capsuleId}`);
}

export async function updateCapsule(formData: FormData) {
  await requireUncle();
  const id = String(formData.get("id") ?? "");
  const childName = String(formData.get("childName") ?? "").trim();
  const dob = String(formData.get("dob") ?? "");
  if (!id || !childName || !dob) throw new Error("Missing fields");

  const capsule = await prisma.capsule.findUnique({
    where: { id },
    select: { id: true, slug: true },
  });
  if (!capsule) throw new Error("Capsule not found");

  // Slug is intentionally immutable to preserve bookmarks.
  await prisma.capsule.update({
    where: { id },
    data: { childName, dob: new Date(dob) },
  });

  revalidatePath("/admin");
  revalidatePath(`/admin/capsule/${id}`);
  revalidatePath(`/c/${capsule.slug}`);
}

export async function setCapsuleHero(formData: FormData) {
  await requireUncle();
  const capsuleId = String(formData.get("capsuleId") ?? "");
  const assetId = String(formData.get("assetId") ?? "");
  if (!capsuleId) throw new Error("Missing capsuleId");

  const capsule = await prisma.capsule.findUnique({
    where: { id: capsuleId },
    select: { slug: true },
  });
  if (!capsule) throw new Error("Capsule not found");

  if (assetId) {
    const owned = await prisma.mediaAsset.findUnique({
      where: { id: assetId },
      select: { capsuleId: true },
    });
    if (!owned || owned.capsuleId !== capsuleId) {
      throw new Error("Asset does not belong to this capsule");
    }
  }

  await prisma.capsule.update({
    where: { id: capsuleId },
    data: { heroAssetId: assetId || null },
  });

  revalidatePath(`/admin/capsule/${capsuleId}`);
  revalidatePath(`/admin/capsule/${capsuleId}/media`);
  revalidatePath(`/c/${capsule.slug}`);
}

export async function deleteAsset(formData: FormData) {
  await requireUncle();
  const id = String(formData.get("id") ?? "");
  if (!id) throw new Error("Missing id");

  const asset = await prisma.mediaAsset.findUnique({
    where: { id },
    select: {
      id: true,
      capsuleId: true,
      storageKey: true,
      thumbKey: true,
      heroOf: { select: { id: true } },
      capsule: { select: { slug: true } },
    },
  });
  if (!asset) return;

  // Clear hero reference first so the FK doesn't block delete.
  if (asset.heroOf) {
    await prisma.capsule.update({
      where: { id: asset.heroOf.id },
      data: { heroAssetId: null },
    });
  }

  await prisma.mediaAsset.delete({ where: { id } });

  // Best-effort storage cleanup. Don't fail the action if the file is already gone.
  try {
    await storage.remove(asset.storageKey);
  } catch {
    // ignore
  }
  if (asset.thumbKey) {
    try {
      await storage.remove(asset.thumbKey);
    } catch {
      // ignore
    }
  }

  revalidatePath(`/admin/capsule/${asset.capsuleId}`);
  revalidatePath(`/admin/capsule/${asset.capsuleId}/media`);
  revalidatePath(`/c/${asset.capsule.slug}`);
  revalidatePath(`/c/${asset.capsule.slug}/timeline`);
  revalidatePath(`/c/${asset.capsule.slug}/videos`);
}

export async function deleteCapsule(formData: FormData) {
  await requireUncle();
  const id = String(formData.get("id") ?? "");
  const confirmName = String(formData.get("confirmName") ?? "");
  if (!id) throw new Error("Missing id");

  const capsule = await prisma.capsule.findUnique({
    where: { id },
    select: { id: true, childName: true, assets: { select: { storageKey: true, thumbKey: true } } },
  });
  if (!capsule) return;
  if (confirmName.trim() !== capsule.childName) {
    throw new Error("Confirmation phrase does not match the child name.");
  }

  // Wipe storage first; cascade will clean DB.
  for (const a of capsule.assets) {
    try {
      await storage.remove(a.storageKey);
    } catch {
      // ignore
    }
    if (a.thumbKey) {
      try {
        await storage.remove(a.thumbKey);
      } catch {
        // ignore
      }
    }
  }

  // heroAssetId would block the cascade — null it first.
  await prisma.capsule.update({
    where: { id },
    data: { heroAssetId: null },
  });
  await prisma.capsule.delete({ where: { id } });

  revalidatePath("/admin");
  redirect("/admin");
}

export async function addCapsuleMember(formData: FormData) {
  await requireUncle();
  const capsuleId = String(formData.get("capsuleId") ?? "");
  const userId = String(formData.get("userId") ?? "");
  const roleRaw = String(formData.get("role") ?? "");
  if (!capsuleId || !userId) throw new Error("Missing fields");
  if (roleRaw !== "PARENT" && roleRaw !== "CHILD") {
    throw new Error("Role must be PARENT or CHILD");
  }

  const [capsule, user] = await Promise.all([
    prisma.capsule.findUnique({ where: { id: capsuleId }, select: { id: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } }),
  ]);
  if (!capsule) throw new Error("Capsule not found");
  if (!user) throw new Error("User not found");
  if (user.role === "UNCLE") {
    throw new Error("Admins already have access to every capsule");
  }
  if (user.role !== roleRaw) {
    throw new Error(`User's role is ${user.role}; cannot add as ${roleRaw}`);
  }

  await prisma.capsuleMember.upsert({
    where: { userId_capsuleId: { userId, capsuleId } },
    update: { role: roleRaw },
    create: { userId, capsuleId, role: roleRaw },
  });

  revalidatePath(`/admin/capsule/${capsuleId}`);
  revalidatePath(`/admin/users`);
}

export async function removeCapsuleMember(formData: FormData) {
  await requireUncle();
  const id = String(formData.get("id") ?? "");
  if (!id) throw new Error("Missing id");
  const member = await prisma.capsuleMember.findUnique({
    where: { id },
    select: { capsuleId: true },
  });
  if (!member) return;
  await prisma.capsuleMember.delete({ where: { id } });
  revalidatePath(`/admin/capsule/${member.capsuleId}`);
  revalidatePath(`/admin/users`);
}


