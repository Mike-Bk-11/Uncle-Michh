"use client";

import { useState } from "react";
import Link from "next/link";
import MemoryForm, { type UploadedAsset } from "./MemoryForm";
import { deleteMemory } from "../../actions";
import { Card } from "../../_ui/Card";
import { Button } from "../../_ui/Button";
import { ConfirmButton } from "../../_ui/ConfirmButton";

type Props = {
  capsuleId: string;
  library: UploadedAsset[];
  memory: {
    id: string;
    title: string;
    occurredOn: string; // ISO date or yyyy-mm-dd
    bodyMd: string;
    assets: UploadedAsset[];
  };
};

export function MemoryRow({ capsuleId, library, memory }: Props) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <Card>
        <MemoryForm
          mode="edit"
          capsuleId={capsuleId}
          memoryId={memory.id}
          library={library}
          initial={{
            title: memory.title,
            occurredOn: memory.occurredOn.slice(0, 10),
            bodyMd: memory.bodyMd,
            assets: memory.assets,
          }}
          onDone={() => setEditing(false)}
        />
      </Card>
    );
  }

  const thumbs = memory.assets.slice(0, 4);

  return (
    <Card>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="text-xs uppercase tracking-wide text-stone-500">
            {memory.occurredOn.slice(0, 10)}
          </div>
          <div className="mt-0.5 truncate text-base font-semibold text-stone-900">
            {memory.title}
          </div>
          {memory.bodyMd && (
            <p className="mt-1 line-clamp-2 text-sm text-stone-600">
              {memory.bodyMd}
            </p>
          )}
          {thumbs.length > 0 && (
            <ul className="mt-3 flex gap-1.5">
              {thumbs.map((a) => (
                <li key={a.id}>
                  {a.kind === "IMAGE" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={a.previewUrl}
                      alt=""
                      className="h-14 w-14 rounded object-cover"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded bg-stone-100 text-[10px] text-stone-600">
                      {a.kind}
                    </div>
                  )}
                </li>
              ))}
              {memory.assets.length > thumbs.length && (
                <li className="flex h-14 w-14 items-center justify-center rounded bg-stone-100 text-xs text-stone-600">
                  +{memory.assets.length - thumbs.length}
                </li>
              )}
            </ul>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setEditing(true)}
          >
            Edit
          </Button>
          <ConfirmButton
            action={deleteMemory}
            hidden={{ id: memory.id }}
            confirmMessage={`Delete memory "${memory.title}"? Attached photos stay in the media library.`}
            successMessage="Memory deleted"
            label="Delete"
          />
        </div>
      </div>
    </Card>
  );
}

export function MemoriesEmpty() {
  return (
    <Card className="text-sm text-stone-500">
      No memories yet. Use the form above to add one.{" "}
      <Link href="#new-memory" className="text-amber-700 hover:underline">
        Jump to form
      </Link>
      .
    </Card>
  );
}
