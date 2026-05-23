"use client";

import { useState, useTransition } from "react";
import { updateCapsule } from "../../actions";
import { Button } from "../../_ui/Button";
import { useToast } from "../../_ui/Toast";

type Props = {
  capsule: {
    id: string;
    slug: string;
    childName: string;
    dob: string; // yyyy-mm-dd
  };
};

export default function CapsuleProfileForm({ capsule }: Props) {
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("id", capsule.id);
    startTransition(async () => {
      try {
        await updateCapsule(fd);
        toast.success("Capsule updated");
        setEditing(false);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    });
  }

  if (!editing) {
    return (
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-stone-900">
            {capsule.childName}
          </h1>
          <p className="text-sm text-stone-500">
            Slug: <span className="font-mono">{capsule.slug}</span> · DOB:{" "}
            {capsule.dob}
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setEditing(true)}
        >
          Edit profile
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1">
        <span className="text-sm font-medium text-stone-700">Child name</span>
        <input
          name="childName"
          required
          defaultValue={capsule.childName}
          className="rounded border border-stone-300 p-2"
        />
      </label>
      <label className="grid gap-1">
        <span className="text-sm font-medium text-stone-700">Date of birth</span>
        <input
          name="dob"
          type="date"
          required
          defaultValue={capsule.dob}
          className="rounded border border-stone-300 p-2"
        />
      </label>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => setEditing(false)}
          disabled={pending}
        >
          Cancel
        </Button>
        <p className="ml-auto self-center text-xs text-stone-500">
          The URL slug stays the same.
        </p>
      </div>
    </form>
  );
}
