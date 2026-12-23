"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Eye, EyeOff, GripVertical, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { StatusLabel } from "@/components/ui/status-label";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { ChoiceList, QuickChoice } from "@/lib/db/quick-choices";
import { addChoiceAction, renameChoiceAction, reorderChoicesAction, setChoiceActiveAction } from "./actions";

type Run = (action: () => Promise<{ ok: boolean; message?: string }>, after?: () => void) => void;

/** One list: drag to reorder, rename, hide or show, and add. Nothing is deleted. */
export function ListEditor({ list, title, items }: { list: ChoiceList; title: string; items: QuickChoice[] }) {
  const router = useRouter();
  const showToast = useToast();
  const [order, setOrder] = useState(items);
  const [adding, setAdding] = useState("");
  const [editing, setEditing] = useState<{ id: string; label: string } | null>(null);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  // Mouse: drag after moving a little. Touch: press and hold, so scrolling never moves items.
  // Keyboard: Space to pick up, arrow keys to move, Space to drop.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const run: Run = (action, after) => {
    setError(undefined);
    startTransition(async () => {
      const result = await action().catch(() => ({ ok: false, message: "Not saved. Check the connection and try again." }));
      if (!result.ok) return setError(result.message);
      after?.();
      router.refresh();
    });
  };

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const before = order;
    const moved = arrayMove(order, order.findIndex((i) => i.id === active.id), order.findIndex((i) => i.id === over.id));
    setOrder(moved);
    setError(undefined);
    startTransition(async () => {
      const result = await reorderChoicesAction(list, moved.map((i) => i.id)).catch(() => ({
        ok: false,
        message: "The new order was not saved. Check the connection and try again.",
      }));
      if (!result.ok) {
        setOrder(before);
        setError(result.message);
      }
    });
  }

  const labelOf = (id: string | number) => order.find((i) => i.id === id)?.label ?? "Item";
  const positionOf = (id: string | number) => order.findIndex((i) => i.id === id) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${labelOf(active.id)}. Position ${positionOf(active.id)} of ${order.length}.`,
    onDragOver: ({ active, over }) => (over ? `${labelOf(active.id)} is over position ${positionOf(over.id)} of ${order.length}.` : undefined),
    onDragEnd: ({ active, over }) =>
      over ? `${labelOf(active.id)} dropped at position ${positionOf(over.id)} of ${order.length}.` : `${labelOf(active.id)} dropped.`,
    onDragCancel: ({ active }) => `Moving ${labelOf(active.id)} cancelled.`,
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-label text-muted">Drag the handle to change the order. On a phone, press and hold the handle first.</p>
      <DndContext
        id={`quick-choices-${list}`}
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable: "To move this item, press Space, use the up and down arrow keys, then press Space again to drop it. Press Escape to cancel.",
          },
        }}
      >
        <SortableContext items={order.map((i) => i.id)} strategy={verticalListSortingStrategy}>
          <ul className="flex flex-col gap-2">
            {order.map((item) => (
              <SortableRow
                key={item.id}
                item={item}
                editing={editing?.id === item.id ? editing.label : null}
                pending={pending}
                onStartEdit={() => setEditing({ id: item.id, label: item.label })}
                onEditChange={(label) => setEditing({ id: item.id, label })}
                onCancelEdit={() => setEditing(null)}
                onSaveEdit={(label) => run(() => renameChoiceAction(item.id, label), () => setEditing(null))}
                onToggle={() =>
                  run(
                    () => setChoiceActiveAction(item.id, !item.active),
                    () => showToast({ message: item.active ? `${item.label} hidden from New visit` : `${item.label} shown again` }),
                  )
                }
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>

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

type RowProps = {
  item: QuickChoice;
  editing: string | null;
  pending: boolean;
  onStartEdit: () => void;
  onEditChange: (label: string) => void;
  onCancelEdit: () => void;
  onSaveEdit: (label: string) => void;
  onToggle: () => void;
};

function SortableRow({ item, editing, pending, onStartEdit, onEditChange, onCancelEdit, onSaveEdit, onToggle }: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-control bg-strip p-2",
        isDragging && "relative z-10 bg-card shadow-raised ring-2 ring-navy",
      )}
    >
      {editing !== null ? (
        <form
          className="flex flex-1 flex-wrap items-end gap-2 pl-1"
          onSubmit={(e) => {
            e.preventDefault();
            onSaveEdit(editing);
          }}
        >
          <div className="min-w-48 flex-1">
            <TextField id={`rename-${item.id}`} label={`New name for ${item.label}`} value={editing} autoFocus onChange={(e) => onEditChange(e.currentTarget.value)} />
          </div>
          <Button type="submit" loading={pending}>
            Save
          </Button>
          <Button variant="quiet" onClick={onCancelEdit}>
            Cancel
          </Button>
        </form>
      ) : (
        <>
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Move ${item.label}`}
            // The page must not scroll while a finger drags the handle.
            className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-control text-muted hover:bg-strip-hover active:cursor-grabbing"
          >
            <GripVertical aria-hidden className="size-5" />
          </button>
          <span className={item.active ? "flex-1 text-body text-ink" : "flex-1 text-body text-muted line-through"}>{item.label}</span>
          {!item.active && <StatusLabel tone="neutral">Hidden</StatusLabel>}
          <IconButton label={`Rename ${item.label}`} icon={<Pencil />} disabled={pending} onClick={onStartEdit} />
          <IconButton label={item.active ? `Hide ${item.label}` : `Show ${item.label}`} icon={item.active ? <EyeOff /> : <Eye />} disabled={pending} onClick={onToggle} />
        </>
      )}
    </li>
  );
}
