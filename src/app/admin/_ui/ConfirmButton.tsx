"use client";

import { useTransition } from "react";
import { Button } from "./Button";
import { useToast } from "./Toast";

type Props = {
  action: (formData: FormData) => Promise<void>;
  hidden?: Record<string, string>;
  /** Window.confirm() message. Set to null for typed-confirmation via `confirmPhrase`. */
  confirmMessage?: string | null;
  /** If set, prompts for the user to type this exact phrase before submitting. */
  confirmPhrase?: string;
  label?: string;
  size?: "sm" | "md";
  variant?: "danger" | "secondary" | "ghost";
  successMessage?: string;
  className?: string;
};

export function ConfirmButton({
  action,
  hidden = {},
  confirmMessage = "Are you sure?",
  confirmPhrase,
  label = "Delete",
  size = "sm",
  variant = "danger",
  successMessage,
  className,
}: Props) {
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  function handleClick() {
    if (confirmPhrase) {
      const typed = window.prompt(
        `To confirm, type: ${confirmPhrase}`,
      );
      if (typed?.trim() !== confirmPhrase) {
        return;
      }
    } else if (confirmMessage) {
      if (!window.confirm(confirmMessage)) return;
    }

    const fd = new FormData();
    for (const [k, v] of Object.entries(hidden)) fd.append(k, v);
    startTransition(async () => {
      try {
        await action(fd);
        if (successMessage) toast.success(successMessage);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    });
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={pending}
      onClick={handleClick}
      className={className}
    >
      {pending ? "…" : label}
    </Button>
  );
}
