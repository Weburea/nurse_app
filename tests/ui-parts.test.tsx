import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { Bell } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { ListTable, type Column } from "@/components/ui/list-table";
import { TextField } from "@/components/ui/field";
import { StatusLabel } from "@/components/ui/status-label";

type Row = { id: string; name: string; complaint: string };

const columns: Column<Row>[] = [
  { key: "name", header: "Person", primary: true, cell: (r) => r.name },
  { key: "complaint", header: "Complaint", cell: (r) => r.complaint },
];

describe("IconButton", () => {
  test("reads its label and count aloud", () => {
    render(<IconButton label="Reminders due" icon={<Bell />} count={3} />);
    expect(screen.getByRole("button", { name: "Reminders due, 3" })).toBeDefined();
  });

  test("hides a zero count", () => {
    render(<IconButton label="Reminders" icon={<Bell />} count={0} />);
    expect(screen.getByRole("button", { name: "Reminders" })).toBeDefined();
  });
});

describe("ListTable", () => {
  test("keeps table meaning for screen readers", () => {
    render(
      <ListTable
        caption="Today's visits"
        columns={columns}
        rows={[{ id: "1", name: "Tobi Sample", complaint: "Headache" }]}
        rowKey={(r) => r.id}
      />,
    );
    const table = screen.getByRole("table", { name: "Today's visits" });
    expect(table).toBeDefined();
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Person", "Complaint"]);
    expect(screen.getByRole("cell", { name: /Headache/ })).toBeDefined();
  });

  test("shows the empty state when there are no rows", () => {
    render(
      <ListTable
        caption="Today's visits"
        columns={columns}
        rows={[]}
        rowKey={(r) => r.id}
        empty={<p>No visits yet today</p>}
      />,
    );
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText("No visits yet today")).toBeDefined();
  });
});

describe("TextField", () => {
  test("links an error message to the input", () => {
    render(<TextField id="time" label="Time" state="error" message="Enter a real time" />);
    const input = screen.getByLabelText("Time");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe("time-message");
  });
});

describe("StatusLabel", () => {
  test("always shows a word, not only a colour", () => {
    render(<StatusLabel tone="alert">Allergy: Milk</StatusLabel>);
    expect(screen.getByText("Allergy: Milk")).toBeDefined();
  });
});
