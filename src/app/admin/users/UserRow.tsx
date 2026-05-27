"use client";

import { useState, useTransition } from "react";
import { resetUserPassword, setUserRole, deleteUser } from "./actions";
import { Button } from "../_ui/Button";
import { ConfirmButton } from "../_ui/ConfirmButton";
import { useToast } from "../_ui/Toast";

type Role = "UNCLE" | "PARENT" | "CHILD";

type Props = {
  user: {
    id: string;
    email: string;
    role: Role;
    createdAt: string;
    memberships: { capsuleSlug: string; capsuleName: string; role: Role }[];
  };
  selfId: string;
};

export function UserRow({ user, selfId }: Props) {
  const [pending, startTransition] = useTransition();
  const [editingRole, setEditingRole] = useState(false);
  const toast = useToast();

  function handleResetPassword() {
    const pw = window.prompt(`Set a new password for ${user.email} (min 8 chars):`);
    if (!pw) return;
    if (pw.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    const fd = new FormData();
    fd.append("id", user.id);
    fd.append("newPassword", pw);
    startTransition(async () => {
      try {
        await resetUserPassword(fd);
        toast.success("Password updated");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    });
  }

  function handleRoleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const role = e.target.value;
    if (role === user.role) {
      setEditingRole(false);
      return;
    }
    if (
      !window.confirm(
        `Change ${user.email} from ${user.role} to ${role}? Any per-capsule memberships that don't match the new role will be removed.`,
      )
    ) {
      e.target.value = user.role;
      return;
    }
    const fd = new FormData();
    fd.append("id", user.id);
    fd.append("role", role);
    startTransition(async () => {
      try {
        await setUserRole(fd);
        toast.success("Role updated");
        setEditingRole(false);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : String(err));
        setEditingRole(false);
      }
    });
  }

  const isSelf = user.id === selfId;

  return (
    <li className="rounded-lg border border-stone-200 bg-white p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-stone-900">{user.email}</span>
            {isSelf && (
              <span className="rounded bg-stone-100 px-1.5 text-xs text-stone-600">
                you
              </span>
            )}
            {editingRole ? (
              <select
                defaultValue={user.role}
                onChange={handleRoleChange}
                disabled={pending}
                onBlur={() => setEditingRole(false)}
                className="rounded border border-stone-300 px-2 py-0.5 text-xs"
              >
                <option value="UNCLE">UNCLE</option>
                <option value="PARENT">PARENT</option>
                <option value="CHILD">CHILD</option>
              </select>
            ) : (
              <button
                type="button"
                onClick={() => setEditingRole(true)}
                className={`rounded px-1.5 text-xs font-semibold ${
                  user.role === "UNCLE"
                    ? "bg-amber-100 text-amber-800"
                    : user.role === "PARENT"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-sky-100 text-sky-800"
                }`}
                title="Click to change role"
              >
                {user.role}
              </button>
            )}
          </div>
          {user.memberships.length > 0 && (
            <div className="mt-1 text-xs text-stone-500">
              Capsules:{" "}
              {user.memberships
                .map((m) => `${m.capsuleName} (${m.role.toLowerCase()})`)
                .join(", ")}
            </div>
          )}
          {user.role !== "UNCLE" && user.memberships.length === 0 && (
            <div className="mt-1 text-xs text-stone-400">
              No capsule access yet. Add them from a capsule&apos;s People section.
            </div>
          )}
          <div className="mt-1 text-xs text-stone-400">
            Created {user.createdAt.slice(0, 10)}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={handleResetPassword}
            disabled={pending}
          >
            Reset password
          </Button>
          {!isSelf && (
            <ConfirmButton
              action={deleteUser}
              hidden={{ id: user.id }}
              confirmMessage={`Delete user ${user.email}? Their logins and capsule memberships will be removed.`}
              successMessage="User deleted"
              label="Delete"
            />
          )}
        </div>
      </div>
    </li>
  );
}
