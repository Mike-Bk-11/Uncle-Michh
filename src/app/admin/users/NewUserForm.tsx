"use client";

import { useState, useTransition } from "react";
import { createUser } from "./actions";
import { Button } from "../_ui/Button";
import { Card, CardHeader, CardTitle } from "../_ui/Card";
import { useToast } from "../_ui/Toast";

export function NewUserForm() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  if (!open) {
    return (
      <div className="mb-4">
        <Button onClick={() => setOpen(true)}>+ New user</Button>
      </div>
    );
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      try {
        await createUser(fd);
        toast.success("User created");
        setOpen(false);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    });
  }

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>New user</CardTitle>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </CardHeader>
      <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-4">
        <label className="grid gap-1 sm:col-span-2">
          <span className="text-sm font-medium text-stone-700">Email</span>
          <input
            name="email"
            type="email"
            required
            className="rounded border border-stone-300 p-2"
          />
        </label>
        <label className="grid gap-1">
          <span className="text-sm font-medium text-stone-700">Password</span>
          <input
            name="password"
            type="password"
            required
            minLength={8}
            className="rounded border border-stone-300 p-2"
          />
        </label>
        <label className="grid gap-1">
          <span className="text-sm font-medium text-stone-700">Role</span>
          <select
            name="role"
            required
            defaultValue="PARENT"
            className="rounded border border-stone-300 p-2"
          >
            <option value="UNCLE">Admin (UNCLE)</option>
            <option value="PARENT">Parent</option>
            <option value="CHILD">Child</option>
          </select>
        </label>
        <div className="sm:col-span-4">
          <Button type="submit" disabled={pending}>
            {pending ? "Creating…" : "Create user"}
          </Button>
          <p className="mt-2 text-xs text-stone-500">
            Admins see and edit every capsule. Parents and children get access
            per capsule via the People section on each capsule page.
          </p>
        </div>
      </form>
    </Card>
  );
}
