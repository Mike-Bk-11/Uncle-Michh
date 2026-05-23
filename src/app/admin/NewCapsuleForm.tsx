"use client";

import { useRef, useState, useTransition } from "react";
import { createCapsule } from "./actions";
import { Button } from "./_ui/Button";
import { Card, CardHeader, CardTitle } from "./_ui/Card";
import { useToast } from "./_ui/Toast";

export default function NewCapsuleForm() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useToast();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        await createCapsule(fd);
        // createCapsule redirects on success; this branch is unlikely.
        toast.success("Capsule created");
        formRef.current?.reset();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        // Next.js redirect throws a special error; ignore it.
        if (msg.includes("NEXT_REDIRECT")) return;
        toast.error(msg);
      }
    });
  }

  if (!open) {
    return (
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-stone-900">
              New capsule
            </h2>
            <p className="text-sm text-stone-500">
              Start a time capsule for another niece or nephew.
            </p>
          </div>
          <Button onClick={() => setOpen(true)}>Add capsule</Button>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>New capsule</CardTitle>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setOpen(false)}
        >
          Cancel
        </Button>
      </CardHeader>
      <form ref={formRef} onSubmit={onSubmit} className="grid gap-3">
        <label className="grid gap-1">
          <span className="text-sm font-medium text-stone-700">Child name</span>
          <input
            name="childName"
            required
            className="rounded border border-stone-300 p-2"
          />
        </label>
        <label className="grid gap-1">
          <span className="text-sm font-medium text-stone-700">Date of birth</span>
          <input
            name="dob"
            type="date"
            required
            className="rounded border border-stone-300 p-2"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1">
            <span className="text-sm font-medium text-stone-700">
              Child login email (optional)
            </span>
            <input
              name="childEmail"
              type="email"
              className="rounded border border-stone-300 p-2"
            />
          </label>
          <label className="grid gap-1">
            <span className="text-sm font-medium text-stone-700">
              Child password (optional — a short PIN is fine)
            </span>
            <input
              name="childPassword"
              type="text"
              className="rounded border border-stone-300 p-2"
            />
          </label>
        </div>
        <div>
          <Button type="submit" disabled={pending}>
            {pending ? "Creating…" : "Create"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
