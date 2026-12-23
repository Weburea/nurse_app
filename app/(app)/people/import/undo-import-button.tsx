"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { undoImportAction } from "./actions";

export function UndoImportButton({ batchId, count }: { batchId: string; count: number }) {
  const router = useRouter();
  const showToast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <>
      <Button variant="secondary" loading={pending} onClick={() => setOpen(true)} icon={<Undo2 aria-hidden className="size-5" />}>
        Undo
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={() =>
          startTransition(async () => {
            const result = await undoImportAction(batchId);
            showToast({ message: result.ok ? `Import undone. ${result.removed} people removed.` : result.message });
            router.refresh();
          })
        }
        title="Undo this whole import?"
        text={`The ${count} people it added will be removed from the app. Their records stay in the history. Use this only for a mistaken import.`}
        confirmLabel="Undo import"
        confirmVariant="danger"
      />
    </>
  );
}
