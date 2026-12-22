import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Column<Row> = {
  key: string;
  header: string;
  cell: (row: Row) => ReactNode;
  /** Shown as the bold title of each card on phones. Use for one column only. */
  primary?: boolean;
};

type ListTableProps<Row> = {
  /** Describes the table for screen readers, e.g. "Today's visits". */
  caption: string;
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  /** Optional menu button at the end of each row. */
  actions?: (row: Row) => ReactNode;
  empty?: ReactNode;
};

/**
 * One table that shows as stacked cards on phones and as rows on a soft grey
 * strip on desktop. Explicit roles keep table meaning when CSS changes the layout.
 */
export function ListTable<Row>({ caption, columns, rows, rowKey, actions, empty }: ListTableProps<Row>) {
  if (rows.length === 0 && empty) return <>{empty}</>;

  return (
    <table role="table" className="block w-full md:table md:border-separate md:border-spacing-y-2">
      <caption className="sr-only">{caption}</caption>
      <thead role="rowgroup" className="sr-only md:not-sr-only md:table-header-group">
        <tr role="row">
          {columns.map((col) => (
            <th
              key={col.key}
              role="columnheader"
              scope="col"
              className="px-4 pb-1 text-left text-label font-medium text-muted"
            >
              {col.header}
            </th>
          ))}
          {actions && (
            <th role="columnheader" scope="col" className="px-4 pb-1 text-right text-label font-medium text-muted">
              Action
            </th>
          )}
        </tr>
      </thead>
      <tbody role="rowgroup" className="flex flex-col gap-2 md:table-row-group">
        {rows.map((row) => (
          <tr
            key={rowKey(row)}
            role="row"
            className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 rounded-card bg-strip p-4 md:table-row md:bg-transparent md:p-0"
          >
            {columns.map((col) => (
              <td
                key={col.key}
                role="cell"
                className={cn(
                  "col-start-1 md:table-cell md:bg-strip md:px-4 md:py-3 md:align-middle",
                  "md:first:rounded-l-control md:last:rounded-r-control",
                  col.primary ? "text-body font-semibold text-ink" : "flex flex-wrap items-center gap-x-2 text-body text-ink",
                )}
              >
                {!col.primary && (
                  <span aria-hidden className="text-label text-muted md:hidden">
                    {col.header}:
                  </span>
                )}
                {col.cell(row)}
              </td>
            ))}
            {actions && (
              <td
                role="cell"
                className="col-start-2 row-start-1 -mt-2 -mr-2 md:m-0 md:table-cell md:rounded-r-control md:bg-strip md:px-2 md:py-1 md:text-right md:align-middle"
              >
                {actions(row)}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
