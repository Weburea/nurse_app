"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { SelectField } from "@/components/ui/field";

/** Search and filters live in the address, so the list is filtered on the server and can be shared. */
export function PeopleFilters({ classes }: { classes: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [, startTransition] = useTransition();

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  }

  // Search as she types, after a short pause.
  useEffect(() => {
    if (q === (params.get("q") ?? "")) return;
    const timer = setTimeout(() => update({ q: q.trim() || null }), 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the typed text should trigger this
  }, [q]);

  const kind = params.get("kind") ?? "all";

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
        <label htmlFor="people-search" className="sr-only">
          Search by name
        </label>
        <input
          id="people-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.currentTarget.value)}
          placeholder="Search by name"
          autoComplete="off"
          className="min-h-12 w-full rounded-control border border-line-strong bg-card pr-4 pl-12 text-body text-ink placeholder:text-muted"
        />
      </div>
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <div className="flex-1">
          <ChoiceChips
            name="kind"
            legend="Show"
            hideLegend
            choices={[
              { value: "all", label: "Everyone" },
              { value: "pupil", label: "Pupils" },
              { value: "staff", label: "Staff" },
            ]}
            value={[kind]}
            onChange={([v]) => update({ kind: v === "all" ? null : v, class: v === "staff" ? null : params.get("class") })}
          />
        </div>
        {kind !== "staff" && classes.length > 0 && (
          <div className="md:w-56">
            <SelectField
              id="class-filter"
              label="Class"
              value={params.get("class") ?? ""}
              onChange={(e) => update({ class: e.currentTarget.value || null })}
            >
              <option value="">All classes</option>
              {classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SelectField>
          </div>
        )}
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 self-start text-label text-ink">
        <input
          type="checkbox"
          checked={params.get("left") === "1"}
          onChange={(e) => update({ left: e.currentTarget.checked ? "1" : null })}
          className="size-5 accent-navy"
        />
        Include people who have left
      </label>
    </div>
  );
}
