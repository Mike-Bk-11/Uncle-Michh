import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { driveFetch } from "./client";

const FILES_API = "https://www.googleapis.com/drive/v3/files";

/**
 * Per-process cache: serializes concurrent ensureCapsuleFolder calls for the
 * same capsule on the same Lambda instance so we don't create N sibling
 * folders when N files upload in parallel.
 */
const inflight = new Map<string, Promise<string>>();

/**
 * Find an existing folder with the given name under a parent, or create one.
 * Returns the folder id.
 */
async function findOrCreateFolder(name: string, parentId: string): Promise<string> {
  // Look for an existing folder with this name as a direct child of parentId.
  const q = encodeURIComponent(
    `name='${name.replace(/'/g, "\\'")}' and '${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
  );
  const listRes = await driveFetch(
    `${FILES_API}?q=${q}&fields=files(id,name)&pageSize=1`,
  );
  if (!listRes.ok) {
    throw new Error(`Drive folder lookup failed: ${listRes.status} ${await listRes.text()}`);
  }
  const listJson = (await listRes.json()) as { files?: { id: string; name: string }[] };
  if (listJson.files && listJson.files.length > 0) {
    return listJson.files[0].id;
  }

  const createRes = await driveFetch(`${FILES_API}?fields=id`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      mimeType: "application/vnd.google-apps.folder",
      parents: [parentId],
    }),
  });
  if (!createRes.ok) {
    throw new Error(`Drive folder create failed: ${createRes.status} ${await createRes.text()}`);
  }
  const createJson = (await createRes.json()) as { id: string };
  return createJson.id;
}

/**
 * Resolve (or lazily create) the Drive folder id for a capsule. Caches the id
 * on the Capsule row so future calls are a single DB lookup. Concurrent calls
 * for the same capsule share one promise to avoid creating duplicate folders.
 */
export async function ensureCapsuleFolder(capsuleId: string): Promise<string> {
  const existing = inflight.get(capsuleId);
  if (existing) return existing;
  const p = (async () => {
    if (!env.GDRIVE_ROOT_FOLDER_ID) {
      throw new Error("GDRIVE_ROOT_FOLDER_ID is not configured.");
    }
    const capsule = await prisma.capsule.findUnique({
      where: { id: capsuleId },
      select: { id: true, slug: true, childName: true, driveFolderId: true },
    });
    if (!capsule) throw new Error(`No such capsule: ${capsuleId}`);
    if (capsule.driveFolderId) return capsule.driveFolderId;

    const name = `${capsule.childName} (${capsule.slug})`;
    const folderId = await findOrCreateFolder(name, env.GDRIVE_ROOT_FOLDER_ID);

    // Cross-instance race: another lambda may have written driveFolderId
    // while we were creating ours. Use a conditional update — only write if
    // still null. If it's already set (winner), prefer that one and trash
    // the duplicate we just created.
    const written = await prisma.capsule.updateMany({
      where: { id: capsuleId, driveFolderId: null },
      data: { driveFolderId: folderId },
    });
    if (written.count === 0) {
      const winner = await prisma.capsule.findUnique({
        where: { id: capsuleId },
        select: { driveFolderId: true },
      });
      if (winner?.driveFolderId && winner.driveFolderId !== folderId) {
        // best-effort cleanup of the loser folder we created
        await driveFetch(`${FILES_API}/${folderId}`, { method: "DELETE" }).catch(() => {});
        return winner.driveFolderId;
      }
    }
    return folderId;
  })();
  inflight.set(capsuleId, p);
  try {
    return await p;
  } finally {
    // Once resolved, keep the cache short-lived: next call hits the DB and
    // finds driveFolderId already populated, so this is cheap.
    inflight.delete(capsuleId);
  }
}
