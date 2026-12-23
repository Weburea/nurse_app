"use client";

import { useEffect, useState, useTransition } from "react";
import { Search } from "lucide-react";
import { StatusLabel } from "@/components/ui/status-label";
import { searchPeopleAction } from "@/app/(app)/visits/new/actions";
import { allergySummary } from "@/lib/people/display";

type Found = Awaited<ReturnType<typeof searchPeopleAction>>[number];

/** Type a few letters of the name, then tap the person. */
export function PersonPicker({ onPick }: { onPick: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Found[]>([]);
  const [searched, setSearched] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) return;
    const timer = setTimeout(
      () =>
        startTransition(async () => {
          setResults(await searchPeopleAction(text));
          setSearched(true);
        }),
      200,
    );
    return () => clearTimeout(timer);
  }, [q]);

  const shown = q.trim().length < 2 ? [] : results;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
        <label htmlFor="visit-person" className="sr-only">
          Who came to the clinic?
        </label>
        <input
          id="visit-person"
          type="search"
          autoComplete="off"
          autoFocus
          placeholder="Type a name"
          value={q}
          onChange={(e) => setQ(e.currentTarget.value)}
          className="min-h-12 w-full rounded-control border border-line-strong bg-card pr-4 pl-12 text-body text-ink placeholder:text-muted"
        />
      </div>
      <div role="status" aria-live="polite" className="sr-only">
        {pending ? "Searching" : searched && q.trim().length >= 2 ? `${shown.length} found` : ""}
      </div>
      {shown.length > 0 && (
        <ul className="flex flex-col gap-2">
          {shown.map((p) => {
            const allergy = allergySummary(p.allergyStatus, []);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onPick(p.id)}
                  className="flex min-h-14 w-full flex-wrap items-center justify-between gap-2 rounded-control bg-strip px-4 py-2 text-left hover:bg-strip-hover"
                >
                  <span className="flex flex-col">
                    <span className="text-body font-semibold text-ink">{p.fullName}</span>
                    <span className="text-label text-muted">{p.kind === "staff" ? "Staff" : (p.className ?? "Pupil")}</span>
                  </span>
                  {p.allergyStatus === "listed" ? (
                    <StatusLabel tone="alert">Has allergies</StatusLabel>
                  ) : (
                    <StatusLabel tone={allergy.tone}>{`Allergies: ${allergy.text}`}</StatusLabel>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {searched && q.trim().length >= 2 && !pending && shown.length === 0 && (
        <p className="text-body text-muted">
          Nobody found. Check the spelling, or add them in People first.
        </p>
      )}
    </div>
  );
}
