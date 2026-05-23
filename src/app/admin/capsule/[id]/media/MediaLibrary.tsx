"use client";

import { useState, useTransition } from "react";
import { deleteAsset, setCapsuleHero } from "../../../actions";
import { Button } from "../../../_ui/Button";
import { Card } from "../../../_ui/Card";
import { ConfirmButton } from "../../../_ui/ConfirmButton";
import { useToast } from "../../../_ui/Toast";

export type LibraryAsset = {
  id: string;
  kind: "IMAGE" | "VIDEO" | "AUDIO";
  mime: string;
  bytes: number;
  width: number | null;
  height: number | null;
  takenAt: string | null;
  createdAt: string;
  memoryCount: number;
  isHero: boolean;
  storageKey: string;
};

type Props = {
  capsuleId: string;
  assets: LibraryAsset[];
};

function humanBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function thumbUrl(a: LibraryAsset): string {
  if (a.kind === "IMAGE") return `/api/media/${a.id}?variant=thumb`;
  return `/api/media/${a.id}`;
}

export default function MediaLibrary({ capsuleId, assets }: Props) {
  const [uploading, setUploading] = useState(0);
  const [pendingHero, startHeroTransition] = useTransition();
  const toast = useToast();

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const fileArr = Array.from(files);
    const count = fileArr.length;
    setUploading((n) => n + count);

    const tasks = fileArr.map(async (file) => {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("capsuleId", capsuleId);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        throw new Error(`${file.name}: ${res.status} ${msg}`);
      }
      return file.name;
    });

    const results = await Promise.allSettled(tasks);
    setUploading((n) => n - count);
    const ok = results.filter((r) => r.status === "fulfilled").length;
    const errs = results
      .filter((r): r is PromiseRejectedResult => r.status === "rejected")
      .map((r) =>
        r.reason instanceof Error ? r.reason.message : String(r.reason),
      );
    if (ok > 0) {
      toast.success(`Uploaded ${ok} file${ok === 1 ? "" : "s"}`);
      // refresh server data
      window.location.reload();
    }
    if (errs.length) toast.error(errs.join("\n"));
  }

  function makeHero(assetId: string) {
    const fd = new FormData();
    fd.append("capsuleId", capsuleId);
    fd.append("assetId", assetId);
    startHeroTransition(async () => {
      try {
        await setCapsuleHero(fd);
        toast.success("Hero updated");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    });
  }

  return (
    <div className="grid gap-4">
      <Card>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-stone-900">
              Upload to library
            </h2>
            <p className="text-xs text-stone-500">
              Files added here are not attached to any memory yet.
            </p>
          </div>
          <input
            type="file"
            accept="image/*,video/*,audio/*"
            multiple
            disabled={uploading > 0}
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = "";
            }}
            className="text-sm"
          />
        </div>
        {uploading > 0 && (
          <p className="mt-2 text-xs text-stone-500">Uploading {uploading}…</p>
        )}
      </Card>

      {assets.length === 0 ? (
        <Card className="text-sm text-stone-500">
          No files yet. Upload some above.
        </Card>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {assets.map((a) => (
            <li key={a.id}>
              <Card className="flex h-full flex-col gap-2 p-3">
                <div className="relative">
                  {a.kind === "IMAGE" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={thumbUrl(a)}
                      alt=""
                      className="aspect-square w-full rounded object-cover"
                    />
                  ) : a.kind === "VIDEO" ? (
                    // eslint-disable-next-line jsx-a11y/media-has-caption
                    <video
                      src={thumbUrl(a)}
                      preload="metadata"
                      controls
                      className="aspect-square w-full rounded bg-black object-contain"
                    />
                  ) : (
                    <audio
                      src={thumbUrl(a)}
                      controls
                      className="flex aspect-square w-full items-center justify-center rounded bg-stone-100"
                    />
                  )}
                  {a.isHero && (
                    <span className="absolute left-1 top-1 rounded bg-amber-700 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      HERO
                    </span>
                  )}
                </div>
                <div className="text-xs text-stone-500">
                  {a.kind} · {humanBytes(a.bytes)}
                  {a.width && a.height ? ` · ${a.width}×${a.height}` : ""}
                </div>
                <div className="text-xs text-stone-500">
                  Used in {a.memoryCount}{" "}
                  {a.memoryCount === 1 ? "memory" : "memories"}
                </div>
                <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                  {a.kind === "IMAGE" && !a.isHero && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={pendingHero}
                      onClick={() => makeHero(a.id)}
                    >
                      Set hero
                    </Button>
                  )}
                  <ConfirmButton
                    action={deleteAsset}
                    hidden={{ id: a.id }}
                    confirmMessage={
                      a.memoryCount > 0
                        ? `Delete this file? It is used in ${a.memoryCount} ${
                            a.memoryCount === 1 ? "memory" : "memories"
                          } and will be removed from them. This cannot be undone.`
                        : "Delete this file? This cannot be undone."
                    }
                    successMessage="File deleted"
                    label="Delete"
                  />
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
