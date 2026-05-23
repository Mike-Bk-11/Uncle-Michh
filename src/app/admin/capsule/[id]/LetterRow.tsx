"use client";

import { useState } from "react";
import LetterForm from "./LetterForm";
import { deleteLetter } from "../../actions";
import { Card } from "../../_ui/Card";
import { Button } from "../../_ui/Button";
import { ConfirmButton } from "../../_ui/ConfirmButton";

type Props = {
  capsuleId: string;
  letter: {
    id: string;
    title: string;
    bodyMd: string;
    unlockAt: string | null; // ISO
    unlockAtAge: number | null;
  };
};

export function LetterRow({ capsuleId, letter }: Props) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <Card>
        <LetterForm
          mode="edit"
          capsuleId={capsuleId}
          letterId={letter.id}
          initial={{
            title: letter.title,
            bodyMd: letter.bodyMd,
            unlockAt: letter.unlockAt ? letter.unlockAt.slice(0, 10) : "",
            unlockAtAge: letter.unlockAtAge != null ? String(letter.unlockAtAge) : "",
          }}
          onDone={() => setEditing(false)}
        />
      </Card>
    );
  }

  const targets: string[] = [];
  if (letter.unlockAtAge != null) targets.push(`age ${letter.unlockAtAge}`);
  if (letter.unlockAt) targets.push(`on ${letter.unlockAt.slice(0, 10)}`);
  const target = targets.length ? `Unlocks ${targets.join(" or ")}` : "No unlock set";

  return (
    <Card>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-semibold text-stone-900">
            {letter.title}
          </div>
          <div className="mt-0.5 text-xs text-stone-500">{target}</div>
          {letter.bodyMd && (
            <p className="mt-2 line-clamp-2 text-sm text-stone-600">
              {letter.bodyMd}
            </p>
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
            action={deleteLetter}
            hidden={{ id: letter.id }}
            confirmMessage={`Delete letter "${letter.title}"?`}
            successMessage="Letter deleted"
            label="Delete"
          />
        </div>
      </div>
    </Card>
  );
}
