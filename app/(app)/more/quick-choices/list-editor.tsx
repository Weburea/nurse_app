"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { StatusLabel } from "@/components/ui/status-label";
import { useToast } from "@/components/ui/toast";
import type { ChoiceList, QuickChoice } from "@/lib/db/quick-choices";
import { addChoiceAction, moveChoiceAction, renameChoiceAction, setChoiceActiveAction } from "./actions";

/** One list: reorder, rename, hide or show, and add. Nothing is deleted. */
export function ListEditor({ list, title, items }: { list: ChoiceList; title: string; items: QuickChoice[] }) {
  const router = useRouter();
  const showToast = useToast();
  const [adding, setAdding] = useState("");
  const [editing, setEditing] = useState<{ id: string; label: string } | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<{ ok: boolean; message?: string }>, after?: () => void) {
    setError(undefined);
    startTransition(async () => {
      const result = await action().catch(() => ({ ok: false, message: "Not saved. Check the connection and try again." }));
      if (!result.ok) return setError(result.message);
      after?.();
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2">
        {items.map((item, i) => (
          <li key={item.id} className="flex flex-wrap items-center gap-2 rounded-control bg-strip p-2 pl-3">
            {editing?.id === item.id ? (
              <form
                className="flex flex-1 flex-wrap items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(() => renameChoiceAction(item.id, editing.label), () => setEditing(null));
                }}
              >
                <div className="min-w-48 flex-1">
                  <TextField
                    id={`rename-${item.id}`}
                    label={`New name for ${item.label}`}
                    value={editing.label}
                    autoFocus
                    onChange={(e) => setEditing({ id: item.id, label: e.currentTarget.value })}
                  />
                </div>
                <Button type="submit" loading={pending}>
                  Save
                </Button>
                <Button variant="quiet" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
              </form>
            ) : (
              <>
                <span className={item.active ? "flex-1 text-body text-ink" : "flex-1 text-body text-muted line-through"}>{item.label}</span>
                {!item.active && <StatusLabel tone="neutral">Hidden</StatusLabel>}
                <IconButton label={`Move ${item.label} up`} icon={<ArrowUp />} disabled={i === 0 || pending} onClick={() => run(() => moveChoiceAction(item.id, "up"))} />
                <IconButton
                  label={`Move ${item.label} down`}
                  icon={<ArrowDown />}
                  disabled={i === items.length - 1 || pending}
                  onClick={() => run(() => moveChoiceAction(item.id, "down"))}
                />
                <IconButton label={`Rename ${item.label}`} icon={<Pencil />} disabled={pending} onClick={() => setEditing({ id: item.id, label: item.label })} />
                <IconButton
                  label={item.active ? `Hide ${item.label}` : `Show ${item.label}`}
                  icon={item.active ? <EyeOff /> : <Eye />}
                  disabled={pending}
                  onClick={() =>
                    run(
                      () => setChoiceActiveAction(item.id, !item.active),
                      () => showToast({ message: item.active ? `${item.label} hidden from New visit` : `${item.label} shown again` }),
                    )
                  }
                />
              </>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="text-label font-medium text-alert">
          {error}
        </p>
      )}
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => addChoiceAction(list, adding), () => setAdding(""));
        }}
      >
        <div className="min-w-48 flex-1">
          <TextField id={`add-${list}`} label={`Add to ${title}`} value={adding} onChange={(e) => setAdding(e.currentTarget.value)} />
        </div>
        <Button type="submit" variant="secondary" loading={pending} disabled={!adding.trim()} icon={<Plus aria-hidden className="size-5" />}>
          Add
        </Button>
      </form>
    </div>
  );
}
