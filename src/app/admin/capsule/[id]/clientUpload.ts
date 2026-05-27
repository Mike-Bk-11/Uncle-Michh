"use client";

/**
 * Browser-side upload pipeline:
 *  - For images: generate a 800px webp thumbnail via Canvas + extract takenAt
 *    via exifr, then PUT both original and thumb directly to storage.
 *  - For video/audio: single direct PUT.
 *  - For local-dev (driver=local): fall back to a multipart POST.
 *
 * Returns the finalized MediaAsset id.
 */

export type UploadKind = "IMAGE" | "VIDEO" | "AUDIO" | "OTHER";

let cachedDriver: "s3" | "local" | "gdrive" | null = null;

async function getDriver(): Promise<"s3" | "local" | "gdrive"> {
  if (cachedDriver) return cachedDriver;
  const res = await fetch("/api/upload/mode", { cache: "no-store" });
  if (!res.ok) throw new Error("Could not detect upload mode");
  const json = (await res.json()) as { driver: "s3" | "local" | "gdrive" };
  cachedDriver = json.driver;
  return json.driver;
}

function kindForFile(file: File): UploadKind {
  if (file.type.startsWith("image/")) return "IMAGE";
  if (file.type.startsWith("video/")) return "VIDEO";
  if (file.type.startsWith("audio/")) return "AUDIO";
  return "OTHER";
}

async function makeThumb(file: File): Promise<{
  blob: Blob;
  width: number;
  height: number;
} | null> {
  // createImageBitmap honors EXIF orientation in modern browsers.
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return null;
  }
  const maxDim = 800;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const tw = Math.max(1, Math.round(bitmap.width * scale));
  const th = Math.max(1, Math.round(bitmap.height * scale));
  const canvas =
    typeof OffscreenCanvas !== "undefined"
      ? new OffscreenCanvas(tw, th)
      : Object.assign(document.createElement("canvas"), { width: tw, height: th });
  const ctx = (canvas as unknown as { getContext(t: string): CanvasRenderingContext2D | null })
    .getContext("2d");
  if (!ctx) {
    bitmap.close?.();
    return null;
  }
  ctx.drawImage(bitmap as unknown as CanvasImageSource, 0, 0, tw, th);
  let blob: Blob | null;
  if ("convertToBlob" in canvas) {
    blob = await (canvas as OffscreenCanvas).convertToBlob({
      type: "image/webp",
      quality: 0.82,
    });
  } else {
    blob = await new Promise<Blob | null>((resolve) =>
      (canvas as HTMLCanvasElement).toBlob((b) => resolve(b), "image/webp", 0.82),
    );
  }
  const width = bitmap.width;
  const height = bitmap.height;
  bitmap.close?.();
  if (!blob) return null;
  return { blob, width, height };
}

async function extractTakenAt(file: File): Promise<string | null> {
  try {
    const mod = (await import("exifr")) as {
      parse: (input: File, opts?: object) => Promise<Record<string, unknown> | null>;
    };
    const tags = await mod.parse(file, { pick: ["DateTimeOriginal", "CreateDate"] });
    const raw = (tags?.DateTimeOriginal ?? tags?.CreateDate) as Date | string | undefined;
    if (!raw) return null;
    const d = raw instanceof Date ? raw : new Date(raw);
    return isNaN(d.getTime()) ? null : d.toISOString();
  } catch {
    return null;
  }
}

function putWithProgress(
  url: string,
  body: Blob,
  contentType: string,
  onProgress?: (frac: number) => void,
): Promise<{ status: number; responseText: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url, true);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
    };
    xhr.onload = () =>
      resolve({ status: xhr.status, responseText: xhr.responseText });
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(body);
  });
}

export interface UploadResult {
  id: string;
  kind: UploadKind;
  name: string;
}

export async function uploadFile(
  file: File,
  capsuleId: string,
  onProgress?: (frac: number) => void,
): Promise<UploadResult> {
  const driver = await getDriver();
  const kind = kindForFile(file);

  if (driver === "local") {
    // Multipart fallback for local dev.
    const fd = new FormData();
    fd.append("file", file);
    fd.append("capsuleId", capsuleId);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    if (!res.ok) {
      throw new Error(`Upload failed: ${res.status} ${await res.text().catch(() => "")}`);
    }
    const json = (await res.json()) as { id: string };
    onProgress?.(1);
    return { id: json.id, kind, name: file.name };
  }

  // Direct-to-storage flow (s3 or gdrive).
  let thumbBlob: Blob | null = null;
  let width: number | undefined;
  let height: number | undefined;
  let takenAt: string | null = null;

  if (kind === "IMAGE") {
    const t = await makeThumb(file);
    if (t) {
      thumbBlob = t.blob;
      width = t.width;
      height = t.height;
    }
    takenAt = await extractTakenAt(file);
  }

  const presignRes = await fetch("/api/upload/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      capsuleId,
      mime: file.type || "application/octet-stream",
      bytes: file.size,
      filename: file.name,
      hasThumb: thumbBlob !== null,
      thumbMime: thumbBlob ? "image/webp" : undefined,
      thumbBytes: thumbBlob?.size,
    }),
  });
  if (!presignRes.ok) {
    throw new Error(`Presign failed: ${presignRes.status} ${await presignRes.text().catch(() => "")}`);
  }
  const presign = (await presignRes.json()) as {
    assetId: string;
    uploadUrl: string;
    sessionToken: string;
    thumbUploadUrl: string | null;
    thumbSessionToken: string | null;
    driver: "s3" | "gdrive";
  };

  // PUT original. For gdrive resumable, the response body is JSON {id, ...}.
  const mainResp = await putWithProgress(
    presign.uploadUrl,
    file,
    file.type || "application/octet-stream",
    onProgress,
  );
  if (mainResp.status < 200 || mainResp.status >= 300) {
    throw new Error(`Upload PUT failed: ${mainResp.status} ${mainResp.responseText}`);
  }
  let driveFileId: string | undefined;
  if (presign.driver === "gdrive") {
    try {
      const parsed = JSON.parse(mainResp.responseText) as { id?: string };
      driveFileId = parsed.id;
    } catch {
      throw new Error("Drive PUT did not return JSON with an id");
    }
  }

  let thumbDriveFileId: string | undefined;
  if (thumbBlob && presign.thumbUploadUrl) {
    const tResp = await putWithProgress(
      presign.thumbUploadUrl,
      thumbBlob,
      "image/webp",
    );
    if (tResp.status < 200 || tResp.status >= 300) {
      throw new Error(`Thumb PUT failed: ${tResp.status} ${tResp.responseText}`);
    }
    if (presign.driver === "gdrive") {
      try {
        const parsed = JSON.parse(tResp.responseText) as { id?: string };
        thumbDriveFileId = parsed.id;
      } catch {
        throw new Error("Drive thumb PUT did not return JSON with an id");
      }
    }
  }

  const finalizeRes = await fetch("/api/upload/finalize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      assetId: presign.assetId,
      sessionToken: presign.sessionToken,
      driveFileId,
      thumbSessionToken: presign.thumbSessionToken ?? undefined,
      thumbDriveFileId,
      width,
      height,
      takenAt,
    }),
  });
  if (!finalizeRes.ok) {
    throw new Error(`Finalize failed: ${finalizeRes.status} ${await finalizeRes.text().catch(() => "")}`);
  }
  const fin = (await finalizeRes.json()) as { id: string };
  return { id: fin.id, kind, name: file.name };
}
