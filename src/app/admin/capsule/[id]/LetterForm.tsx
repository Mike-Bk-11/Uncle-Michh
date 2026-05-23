"use client";

import { useRef, useTransition } from "react";
import { createLetter, updateLetter } from "../../actions";
import { Button } from "../../_ui/Button";
import { useToast } from "../../_ui/Toast";

type Props =
  | {
      mode?: "create";
      capsuleId: string;
      letterId?: undefined;
      initial?: undefined;
      onDone?: () => void;
    }
  | {
      mode: "edit";
      capsuleId: string;
      letterId: string;
      initial: {
        title: string;
        bodyMd: string;
        unlockAt: string; // yyyy-mm-dd or ""
        unlockAtAge: string; // number string or ""
      };
      onDone?: () => void;
    };

export default function LetterForm(props: Props) {
  const mode = props.mode ?? "create";
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useToast();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        if (props.mode === "edit") {
          fd.set("id", props.letterId);
          await updateLetter(fd);
          toast.success("Letter updated");
        } else {
          await createLetter(fd);
          toast.success("Letter added");
          formRef.current?.reset();
        }
        props.onDone?.();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    });
  }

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
        <span className="text-sm font-medium text-stone-700">Body (markdown)</span>
        <textarea
          name="bodyMd"
          rows={6}
          defaultValue={props.initial?.bodyMd ?? ""}
          className="rounded border border-stone-300 p-2 font-mono text-sm"
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1">
          <span className="text-sm font-medium text-stone-700">Unlock on date</span>
          <input
            name="unlockAt"
            type="date"
            defaultValue={props.initial?.unlockAt ?? ""}
            className="rounded border border-stone-300 p-2"
          />
        </label>
        <label className="grid gap-1">
          <span className="text-sm font-medium text-stone-700">
            Or unlock at age
          </span>
          <input
            name="unlockAtAge"
            type="number"
            min={0}
            max={120}
            defaultValue={props.initial?.unlockAtAge ?? ""}
            className="rounded border border-stone-300 p-2"
          />
        </label>
      </div>
      <p className="text-xs text-stone-500">Set at least one of the two.</p>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : mode === "edit" ? "Save changes" : "Add letter"}
        </Button>
        {mode === "edit" && props.onDone && (
          <Button
            type="button"
            variant="secondary"
            onClick={() => props.onDone?.()}
            disabled={pending}
          >
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
