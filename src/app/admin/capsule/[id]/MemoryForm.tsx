"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createMemory, updateMemory } from "../../actions";
import { Button } from "../../_ui/Button";
import { useToast } from "../../_ui/Toast";

export type UploadedAsset = {
  id: string;
  name: string;
  previewUrl: string;
  kind: "IMAGE" | "VIDEO" | "AUDIO" | "OTHER";
};

type Props =
  | {
      mode?: "create";
      capsuleId: string;
      memoryId?: undefined;
      initial?: undefined;
      library?: UploadedAsset[];
      onDone?: () => void;
    }
  | {
      mode: "edit";
      capsuleId: string;
      memoryId: string;
      initial: {
        title: string;
        occurredOn: string;
        bodyMd: string;
        assets: UploadedAsset[];
      };
      library?: UploadedAsset[];
      onDone?: () => void;
    };

export default function MemoryForm(props: Props) {
  const mode = props.mode ?? "create";
  const initialAssets = props.initial?.assets ?? [];
  const library = props.library ?? [];
  const [assets, setAssets] = useState<UploadedAsset[]>(initialAssets);
  const [uploading, setUploading] = useState(0);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useToast();

  const initialAssetsRef = props.mode === "edit" ? props.initial.assets : null;
  useEffect(() => {
    if (initialAssetsRef) setAssets(initialAssetsRef);
  }, [initialAssetsRef]);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    // Snapshot before the input is cleared by the caller — FileList is live.
    const fileArr = Array.from(files);
    const count = fileArr.length;
    setUploading((n) => n + count);

    const tasks = fileArr.map(async (file) => {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("capsuleId", props.capsuleId);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        throw new Error(`Upload failed for ${file.name}: ${res.status} ${msg}`);
      }
      const json = (await res.json()) as { id: string };
      const kind: UploadedAsset["kind"] = file.type.startsWith("image/")
        ? "IMAGE"
        : file.type.startsWith("video/")
        ? "VIDEO"
        : file.type.startsWith("audio/")
        ? "AUDIO"
        : "OTHER";
      const previewUrl =
        kind === "IMAGE"
          ? `/api/media/${json.id}?variant=thumb`
          : URL.createObjectURL(file);
      return { id: json.id, name: file.name, previewUrl, kind } satisfies UploadedAsset;
    });

    const results = await Promise.allSettled(tasks);
    setUploading((n) => n - count);
    const ok: UploadedAsset[] = [];
    const errs: string[] = [];
    for (const r of results) {
      if (r.status === "fulfilled") ok.push(r.value);
      else errs.push(r.reason instanceof Error ? r.reason.message : String(r.reason));
    }
    if (ok.length) setAssets((prev) => [...prev, ...ok]);
    if (errs.length) toast.error(errs.join("\n"));
  }

  function removeAsset(id: string) {
    setAssets((prev) => prev.filter((a) => a.id !== id));
  }

  function addFromLibrary(a: UploadedAsset) {
    setAssets((prev) => (prev.some((p) => p.id === a.id) ? prev : [...prev, a]));
  }

  function moveAsset(from: number, to: number) {
    if (from === to || from < 0 || to < 0) return;
    setAssets((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (uploading > 0) {
      toast.error("Wait for uploads to finish.");
      return;
    }
    const fd = new FormData(e.currentTarget);
    fd.set("assetIds", JSON.stringify(assets.map((a) => a.id)));
    startTransition(async () => {
      try {
        if (props.mode === "edit") {
          fd.set("id", props.memoryId);
          await updateMemory(fd);
          toast.success("Memory updated");
        } else {
          await createMemory(fd);
          toast.success("Memory added");
          formRef.current?.reset();
          setAssets([]);
        }
        props.onDone?.();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    });
  }

  const disabled = uploading > 0 || pending;

  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-3">
      {mode === "create" && (
        <input type="hidden" name="capsuleId" value={props.capsuleId} />
      )}
      <label className="grid gap-1">
        <span className="text-sm font-medium text-stone-700">Title</span>
        <input
          name="title"
          required
          defaultValue={props.initial?.title ?? ""}
          className="rounded border border-stone-300 p-2"
        />
      </label>
      <label className="grid gap-1">
        <span className="text-sm font-medium text-stone-700">Date it happened</span>
        <input
          name="occurredOn"
          type="date"
          required
          defaultValue={props.initial?.occurredOn ?? ""}
          className="rounded border border-stone-300 p-2"
        />
      </label>
      <label className="grid gap-1">
        <span className="text-sm font-medium text-stone-700">Body (markdown)</span>
        <textarea
          name="bodyMd"
          rows={4}
          defaultValue={props.initial?.bodyMd ?? ""}
          className="rounded border border-stone-300 p-2 font-mono text-sm"
        />
      </label>

      <label className="grid gap-1">
        <span className="text-sm font-medium text-stone-700">Photos / videos</span>
        <input
          type="file"
          accept="image/*,video/*,audio/*"
          multiple
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
          className="text-sm"
        />
        {uploading > 0 && (
          <span className="text-xs text-stone-500">Uploading {uploading}…</span>
        )}
      </label>

      {library.length > 0 && (
        <div className="rounded border border-stone-200 bg-stone-50 p-2">
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            className="text-sm font-medium text-amber-700 hover:underline"
          >
            {pickerOpen ? "Hide library" : `Pick from library (${library.length})`}
          </button>
          {pickerOpen && (
            <ul className="mt-2 grid max-h-72 grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6">
              {library.map((a) => {
                const selected = assets.some((p) => p.id === a.id);
                return (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() => addFromLibrary(a)}
                      disabled={selected}
                      className={`relative block w-full overflow-hidden rounded ${
                        selected
                          ? "opacity-40"
                          : "hover:ring-2 hover:ring-amber-500"
                      }`}
                      title={selected ? "Already added" : `Add ${a.name}`}
                    >
                      {a.kind === "IMAGE" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={a.previewUrl}
                          alt={a.name}
                          className="aspect-square w-full object-cover"
                        />
                      ) : (
                        <div className="flex aspect-square w-full items-center justify-center bg-stone-200 text-xs text-stone-700">
                          {a.kind}
                        </div>
                      )}
                      {selected && (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-xs font-semibold text-white">
                          Added
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {assets.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {assets.map((a, i) => (
            <li
              key={a.id}
              draggable
              onDragStart={() => setDragIndex(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null) moveAsset(dragIndex, i);
                setDragIndex(null);
              }}
              onDragEnd={() => setDragIndex(null)}
              className={`group relative cursor-move ${
                dragIndex === i ? "opacity-50" : ""
              }`}
              title="Drag to reorder"
            >
              {a.kind === "IMAGE" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={a.previewUrl}
                  alt={a.name}
                  className="aspect-square w-full rounded object-cover"
                />
              ) : (
                <div className="flex aspect-square w-full items-center justify-center rounded bg-stone-100 text-xs text-stone-600">
                  {a.kind}
                </div>
              )}
              <span className="absolute left-1 top-1 rounded bg-black/60 px-1.5 text-xs text-white">
                {i + 1}
              </span>
              <button
                type="button"
                onClick={() => removeAsset(a.id)}
                className="absolute right-1 top-1 rounded bg-black/60 px-1.5 text-xs text-white opacity-0 transition group-hover:opacity-100"
                aria-label={`Remove ${a.name}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        <Button type="submit" disabled={disabled}>
          {pending ? "Saving…" : mode === "edit" ? "Save changes" : "Add memory"}
        </Button>
        {mode === "edit" && props.onDone && (
          <Button
            type="button"
            variant="secondary"
            onClick={() => props.onDone?.()}
            disabled={disabled}
          >
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
