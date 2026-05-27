"use client";

import { useState, useTransition } from "react";
import { addCapsuleMember } from "../../actions";
import { Button } from "../../_ui/Button";
import { useToast } from "../../_ui/Toast";

type Role = "PARENT" | "CHILD";

type EligibleUser = { id: string; email: string; role: Role };

type Props = {
  capsuleId: string;
  eligible: EligibleUser[];
};

export function PeopleForm({ capsuleId, eligible }: Props) {
  const [role, setRole] = useState<Role>("PARENT");
  const [userId, setUserId] = useState("");
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  const choices = eligible.filter((u) => u.role === role);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!userId) {
      toast.error("Pick a user");
      return;
    }
    const fd = new FormData();
    fd.append("capsuleId", capsuleId);
    fd.append("userId", userId);
    fd.append("role", role);
    startTransition(async () => {
      try {
        await addCapsuleMember(fd);
        toast.success("Added to capsule");
        setUserId("");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    });
  }

  if (eligible.length === 0) {
    return (
      <p className="text-sm text-stone-500">
        No eligible users yet.{" "}
        <a className="text-amber-700 hover:underline" href="/admin/users">
          Create a parent or child user
        </a>{" "}
        first.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-[1fr,1fr,auto]">
      <label className="grid gap-1">
        <span className="text-sm font-medium text-stone-700">Role</span>
        <select
          value={role}
          onChange={(e) => {
            setRole(e.target.value as Role);
            setUserId("");
          }}
          className="rounded border border-stone-300 p-2"
        >
          <option value="PARENT">Parent (can contribute)</option>
          <option value="CHILD">Child (read-only)</option>
        </select>
      </label>
      <label className="grid gap-1">
        <span className="text-sm font-medium text-stone-700">User</span>
        <select
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          className="rounded border border-stone-300 p-2"
        >
          <option value="">
            {choices.length === 0
              ? `No available ${role.toLowerCase()} users`
              : "Pick a user…"}
          </option>
          {choices.map((u) => (
            <option key={u.id} value={u.id}>
              {u.email}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-end">
        <Button type="submit" disabled={pending || !userId}>
          {pending ? "Adding…" : "Add"}
        </Button>
      </div>
    </form>
  );
}
