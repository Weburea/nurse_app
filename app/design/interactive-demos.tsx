"use client";

import { useState } from "react";
import { EllipsisVertical, ListChecks } from "lucide-react";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { ListTable, type Column } from "@/components/ui/list-table";
import { StatusLabel } from "@/components/ui/status-label";
import { useToast } from "@/components/ui/toast";

type SampleVisit = {
  id: string;
  time: string;
  name: string;
  kind: "Pupil" | "Staff";
  complaint: string;
  status: "Open" | "Closed";
};

const sampleVisits: SampleVisit[] = [
  { id: "1", time: "9:30 AM", name: "Tobi Sample", kind: "Pupil", complaint: "Headache", status: "Open" },
  { id: "2", time: "10:15 AM", name: "Ada Example", kind: "Pupil", complaint: "Grazed knee", status: "Closed" },
  { id: "3", time: "12:10 PM", name: "Mr Test Teacher", kind: "Staff", complaint: "Cough", status: "Closed" },
];

const columns: Column<SampleVisit>[] = [
  { key: "name", header: "Person", primary: true, cell: (v) => v.name },
  { key: "time", header: "Time", cell: (v) => v.time },
  { key: "kind", header: "Pupil or staff", cell: (v) => v.kind },
  { key: "complaint", header: "Complaint", cell: (v) => v.complaint },
  {
    key: "status",
    header: "Status",
    cell: (v) => <StatusLabel tone={v.status === "Open" ? "waiting" : "good"}>{v.status}</StatusLabel>,
  },
];

export function InteractiveDemos() {
  const [sheetFor, setSheetFor] = useState<SampleVisit | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const showToast = useToast();

  return (
    <>
      <Card>
        <CardHeader title="List that becomes a table" icon={<ListChecks />} action={<Button variant="quiet">See all</Button>} />
        <p className="mb-3 text-label text-muted">Cards on a phone, rows on desktop. Tap the menu on a row.</p>
        <ListTable
          caption="Sample visits"
          columns={columns}
          rows={sampleVisits}
          rowKey={(v) => v.id}
          actions={(v) => (
            <IconButton label={`Actions for ${v.name}`} icon={<EllipsisVertical />} className="border-0 bg-transparent" onClick={() => setSheetFor(v)} />
          )}
        />
      </Card>

      <Card>
        <CardHeader title="Bottom sheet, dialog and toast" />
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setSheetFor(sampleVisits[0])}>
            Open bottom sheet
          </Button>
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            Remove visit
          </Button>
          <Button
            onClick={() =>
              showToast({
                message: "Visit saved",
                actionLabel: "Undo",
                onAction: () => showToast({ message: "Visit removed. Nothing was lost." }),
              })
            }
          >
            Save and show toast
          </Button>
        </div>
      </Card>

      <BottomSheet open={sheetFor !== null} onClose={() => setSheetFor(null)} title={sheetFor ? sheetFor.name : "Actions"}>
        <div className="flex flex-col gap-2">
          <Button variant="secondary" fullWidth onClick={() => setSheetFor(null)}>
            Add update
          </Button>
          <Button variant="secondary" fullWidth onClick={() => setSheetFor(null)}>
            10 more minutes
          </Button>
          <Button variant="secondary" fullWidth onClick={() => setSheetFor(null)}>
            Mark parent informed
          </Button>
          <Button fullWidth onClick={() => setSheetFor(null)}>
            Done
          </Button>
        </div>
      </BottomSheet>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => showToast({ message: "Visit removed", actionLabel: "Undo", onAction: () => undefined })}
        title="Remove this visit?"
        text="It will leave the daily log. The record is kept in the history and can be brought back."
        confirmLabel="Remove visit"
        confirmVariant="danger"
      />
    </>
  );
}
