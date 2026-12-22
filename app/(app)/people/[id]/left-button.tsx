"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DoorOpen, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { setActiveAction } from "../actions";

/** Nobody is deleted. Marking someone as left hides them from lists and can be undone. */
export function LeftButton({ personId, name, active }: { personId: string; name: string; active: boolean }) {
  const router = useRouter();
  const showToast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function change(nextActive: boolean) {
    startTransition(async () => {
      const result = await setActiveAction(personId, nextActive);
      if (!result.ok) return showToast({ message: "That did not work. Please try again." });
      router.refresh();
      showToast({
        message: nextActive ? `${name} is back on the lists` : `${name} is marked as left`,
        actionLabel: "Undo",
        onAction: () => change(!nextActive),
      });
    });
  }

  if (!active) {
    return (
      <Button variant="secondary" loading={pending} onClick={() => change(true)} icon={<Undo2 aria-hidden className="size-5" />}>
        Mark as back at school
      </Button>
    );
  }

  return (
    <>
      <Button variant="secondary" loading={pending} onClick={() => setOpen(true)} icon={<DoorOpen aria-hidden className="size-5" />}>
        Mark as left
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={() => change(false)}
        title={`Mark ${name} as left?`}
        text="They will be hidden from lists and from New visit. Nothing is deleted: their records and visits stay, and you can bring them back."
        confirmLabel="Mark as left"
      />
    </>
  );
}
