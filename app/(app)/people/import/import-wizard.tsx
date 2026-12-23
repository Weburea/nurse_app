"use client";

import { useMemo, useState, useTransition, type ChangeEvent } from "react";
import Link from "next/link";
import { CircleAlert, CircleCheck, FileUp, Info, TriangleAlert, Undo2, Users } from "lucide-react";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { SelectField, TextField } from "@/components/ui/field";
import { StatusLabel } from "@/components/ui/status-label";
import type { LookAlike } from "@/lib/db/people";
import { guessColumns, IMPORT_FIELDS, type ColumnMap, type FieldKey } from "@/lib/import/columns";
import { toTable, type CsvTable } from "@/lib/import/csv";
import { guessOrder, longDate, parseDate, type DateOrder } from "@/lib/import/dates";
import { buildRow, repeatsInFile, type BuiltRow } from "@/lib/import/rows";
import { namesLookAlike } from "@/lib/people/similar";
import { checkLookAlikesAction, importAction, undoImportAction } from "./actions";

type Step = "file" | "columns" | "check" | "done";
type Choice = "import" | "skip";

const MAX_ROWS = 1000;

export function ImportWizard({ schoolYears }: { schoolYears: string[] }) {
  const [step, setStep] = useState<Step>("file");
  const [fileName, setFileName] = useState("");
  const [fileError, setFileError] = useState<string>();
  const [table, setTable] = useState<CsvTable | null>(null);
  const [map, setMap] = useState<ColumnMap | null>(null);
  const [order, setOrder] = useState<DateOrder>("mdy");
  const [year, setYear] = useState(schoolYears[0]);
  const [edits, setEdits] = useState<Record<number, Record<number, string>>>({});
  const [choices, setChoices] = useState<Record<number, Choice>>({});
  const [lookAlikes, setLookAlikes] = useState<Record<number, LookAlike[]>>({});
  const [result, setResult] = useState<{ batchId: string; count: number } | null>(null);
  const [message, setMessage] = useState<string>();
  const [pending, startTransition] = useTransition();

  // Rows are rebuilt whenever the matching, the date order or a fix changes.
  const built: BuiltRow[] = useMemo(() => {
    if (!table || !map) return [];
    return table.rows.map((cells, i) => {
      const rowNumber = i + 2;
      const fixed = cells.map((c, col) => edits[rowNumber]?.[col] ?? c);
      return buildRow(fixed, rowNumber, map, order);
    });
  }, [table, map, order, edits]);

  const repeats = useMemo(() => repeatsInFile(built, namesLookAlike), [built]);

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    setFileError(undefined);
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) return setFileError("Choose a CSV file. In Google Sheets: File, Download, Comma-separated values.");
    if (file.size > 5 * 1024 * 1024) return setFileError("This file is too large. Export only the form answers.");
    // Read on this device only. The file is never uploaded or kept.
    const parsed = toTable(await file.text());
    if (parsed.headers.length < 2 || parsed.rows.length === 0) return setFileError("No answers were found in this file.");
    if (parsed.rows.length > MAX_ROWS) return setFileError(`This file has more than ${MAX_ROWS} rows. Split it into smaller files.`);

    const guessed = guessColumns(parsed.headers, parsed.rows);
    const dobColumn = guessed.dateOfBirth;
    setFileName(file.name);
    setTable(parsed);
    setMap(guessed);
    setOrder(dobColumn >= 0 ? (guessOrder(parsed.rows.map((r) => r[dobColumn])) ?? "mdy") : "mdy");
    setEdits({});
    setStep("columns");
  }

  function goToCheck() {
    if (!map || map.fullName < 0) return setMessage("Choose which column holds the child's name.");
    setMessage(undefined);
    startTransition(async () => {
      const found = await checkLookAlikesAction(built.map((b) => ({ rowNumber: b.person.rowNumber, fullName: b.person.fullName })));
      setLookAlikes(found);
      // Rows that may already be here, or repeat earlier rows, start as Skip. The nurse decides.
      const start: Record<number, Choice> = {};
      const seen: number[] = [];
      for (const b of built) {
        const repeatOfEarlier = (repeats.get(b.person.rowNumber) ?? []).some((r) => seen.includes(r));
        const hasError = b.issues.some((i) => i.level === "error");
        start[b.person.rowNumber] = hasError || found[b.person.rowNumber] || repeatOfEarlier ? "skip" : "import";
        seen.push(b.person.rowNumber);
      }
      setChoices(start);
      setStep("check");
    });
  }

  const ready = built.filter((b) => choices[b.person.rowNumber] === "import" && !b.issues.some((i) => i.level === "error"));
  const needFixing = built.filter((b) => b.issues.some((i) => i.level === "error"));
  const blanks = ready.reduce((sum, b) => sum + b.blanks, 0);

  function runImport() {
    setMessage(undefined);
    startTransition(async () => {
      const answer = await importAction({ people: ready.map((b) => b.person), schoolYear: year });
      if (!answer.ok) return setMessage(answer.message);
      setResult({ batchId: answer.batchId, count: answer.count });
      setStep("done");
    });
  }

  function undo() {
    if (!result) return;
    startTransition(async () => {
      const answer = await undoImportAction(result.batchId);
      setMessage(answer.ok ? `Import undone. ${answer.removed} people removed. Their records are kept in the history.` : answer.message);
      if (answer.ok) setResult(null);
    });
  }

  const setCell = (rowNumber: number, column: number, value: string) =>
    setEdits((prev) => ({ ...prev, [rowNumber]: { ...prev[rowNumber], [column]: value } }));

  const stepNames: Record<Step, string> = { file: "1. Choose file", columns: "2. Match columns", check: "3. Check", done: "4. Done" };

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <ol className="flex flex-wrap gap-2" aria-label="Steps">
        {(Object.keys(stepNames) as Step[]).map((s) => (
          <li key={s} aria-current={s === step ? "step" : undefined}>
            <StatusLabel tone={s === step ? "info" : "neutral"}>{stepNames[s]}</StatusLabel>
          </li>
        ))}
      </ol>

      {message && (
        <p role="alert" className="flex items-start gap-2 rounded-card bg-waiting-soft p-4 text-body text-waiting">
          <Info aria-hidden className="mt-0.5 size-5 shrink-0" />
          {message}
        </p>
      )}

      {step === "file" && (
        <Card>
          <CardHeader title="Choose the file" icon={<FileUp />} />
          <ol className="mb-4 flex list-decimal flex-col gap-1 pl-5 text-body text-ink">
            <li>Open the form&apos;s answers in Google Sheets.</li>
            <li>Choose File, then Download, then Comma-separated values (.csv).</li>
            <li>Choose that file below.</li>
          </ol>
          <p className="mb-4 text-label text-muted">
            The file is read on this device only. It is never uploaded or kept. Only the details you check are saved.
          </p>
          <label
            htmlFor="csv-file"
            className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-control bg-brand-strong px-5 text-body font-semibold text-white hover:bg-brand-hover"
          >
            <FileUp aria-hidden className="size-5" />
            Choose CSV file
          </label>
          <input id="csv-file" type="file" accept=".csv,text/csv" className="sr-only" onChange={chooseFile} />
          {fileError && (
            <p role="alert" className="mt-3 flex items-start gap-2 text-label font-medium text-alert">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              {fileError}
            </p>
          )}
        </Card>
      )}

      {step === "columns" && table && map && (
        <>
          <Card>
            <CardHeader title="Dates in this file" />
            <ChoiceChips
              name="order"
              legend="How are dates written?"
              choices={[
                { value: "mdy", label: "Month first, 02/14/2025 (Google Form)" },
                { value: "dmy", label: "Day first, 14/02/2025 (notebook)" },
              ]}
              value={[order]}
              onChange={([o]) => setOrder(o === "dmy" ? "dmy" : "mdy")}
            />
            {map.dateOfBirth >= 0 && (
              <DateCheck sample={table.rows.map((r) => r[map.dateOfBirth]).find(Boolean) ?? ""} order={order} />
            )}
          </Card>
          <Card>
            <CardHeader title="Medicine consent" />
            <SelectField id="school-year" label="These answers are for the school year" value={year} onChange={(e) => setYear(e.currentTarget.value)}>
              {schoolYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </SelectField>
          </Card>
          <Card>
            <CardHeader title={`Match the columns in ${fileName}`} />
            <p className="mb-4 text-label text-muted">
              Most are matched already. Change any that are wrong. {table.rows.length} rows found.
            </p>
            <div className="grid gap-5 md:grid-cols-2">
              {IMPORT_FIELDS.map((field) => {
                const index = map[field.key];
                const example = index >= 0 ? table.rows.map((r) => r[index]).find(Boolean) : undefined;
                return (
                  <SelectField
                    key={field.key}
                    id={`col-${field.key}`}
                    label={field.label}
                    hint={example ? `For example: ${example.slice(0, 60)}` : undefined}
                    value={String(index)}
                    onChange={(e) => setMap({ ...map, [field.key as FieldKey]: Number(e.currentTarget.value) })}
                  >
                    <option value="-1">Not in this file</option>
                    {table.headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h.slice(0, 80) || `Column ${i + 1}`}
                      </option>
                    ))}
                  </SelectField>
                );
              })}
            </div>
            <p className="mt-4 text-label text-muted">
              {map.agreements.length} agreement columns found (&quot;I have read and understood&quot;).
            </p>
          </Card>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setStep("file")}>
              Choose another file
            </Button>
            <Button loading={pending} onClick={goToCheck}>
              Next: check the rows
            </Button>
          </div>
        </>
      )}

      {step === "check" && map && (
        <>
          <Card>
            <CardHeader title="Check before importing" />
            <ul className="flex flex-col gap-1 text-body text-ink">
              <li>
                <strong>{ready.length}</strong> ready to import
              </li>
              <li>
                <strong>{built.length - ready.length}</strong> skipped or needing a fix
              </li>
              <li className="text-muted">{blanks} blank answers will be saved as Not recorded, never as None.</li>
            </ul>
          </Card>

          <ul className="flex flex-col gap-3">
            {built.map((b) => {
              const n = b.person.rowNumber;
              const errors = b.issues.filter((i) => i.level === "error");
              const warnings = b.issues.filter((i) => i.level === "warning");
              const notes = b.issues.filter((i) => i.level === "note");
              const existing = lookAlikes[n] ?? [];
              const sameFile = repeats.get(n) ?? [];
              const choice = choices[n] ?? "skip";
              return (
                <li key={n}>
                  <Card className={errors.length ? "border-l-4 border-alert" : warnings.length || existing.length ? "border-l-4 border-waiting" : ""}>
                    <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-card-title font-semibold text-ink">{b.person.fullName || "No name"}</p>
                        <p className="text-label text-muted">
                          Row {n}
                          {b.person.className ? `, ${b.person.className}` : ""}
                          {notes.length ? `, ${notes.map((x) => x.message).join(", ")}` : ""}
                        </p>
                      </div>
                      <ChoiceChips
                        name={`choice-${n}`}
                        legend={`Import row ${n}?`}
                        hideLegend
                        choices={[
                          { value: "import", label: "Import", disabled: errors.length > 0 },
                          { value: "skip", label: "Skip" },
                        ]}
                        value={[errors.length ? "skip" : choice]}
                        onChange={([c]) => setChoices({ ...choices, [n]: c === "import" ? "import" : "skip" })}
                      />
                    </div>

                    {errors.map((e) => (
                      <p key={e.message} className="mb-2 flex items-start gap-2 text-label font-medium text-alert">
                        <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                        {e.message}
                      </p>
                    ))}
                    {errors.length > 0 && (
                      <div className="mb-3 grid gap-3 md:grid-cols-2">
                        {map.fullName >= 0 && (
                          <TextField
                            id={`fix-name-${n}`}
                            label="Name"
                            defaultValue={b.person.fullName}
                            onBlur={(e) => setCell(n, map.fullName, e.currentTarget.value)}
                          />
                        )}
                        {map.dateOfBirth >= 0 && (
                          <TextField
                            id={`fix-dob-${n}`}
                            label={order === "mdy" ? "Date of birth (month/day/year)" : "Date of birth (day/month/year)"}
                            hint="Leave blank if not known"
                            defaultValue={edits[n]?.[map.dateOfBirth] ?? ""}
                            onBlur={(e) => setCell(n, map.dateOfBirth, e.currentTarget.value)}
                          />
                        )}
                      </div>
                    )}

                    {existing.length > 0 && (
                      <p className="mb-2 flex items-start gap-2 text-label text-waiting">
                        <Users aria-hidden className="mt-0.5 size-4 shrink-0" />
                        <span>
                          May already be in the app:{" "}
                          {existing.map((p, i) => (
                            <span key={p.id}>
                              {i > 0 && ", "}
                              <Link href={`/people/${p.id}`} target="_blank" className="font-semibold underline underline-offset-4">
                                {p.fullName}
                              </Link>
                            </span>
                          ))}
                          . Choose Import only if this is someone else.
                        </span>
                      </p>
                    )}
                    {sameFile.length > 0 && (
                      <p className="mb-2 flex items-start gap-2 text-label text-waiting">
                        <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                        Also in this file on row {sameFile.join(", ")}. Import only one.
                      </p>
                    )}
                    {warnings.map((w) => (
                      <p key={w.message} className="mb-2 flex items-start gap-2 text-label text-waiting">
                        <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                        {w.message}
                      </p>
                    ))}
                    {!errors.length && !warnings.length && !existing.length && !sameFile.length && (
                      <p className="flex items-center gap-2 text-label text-good">
                        <CircleCheck aria-hidden className="size-4" />
                        No problems found
                      </p>
                    )}
                  </Card>
                </li>
              );
            })}
          </ul>

          <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 flex flex-col-reverse gap-2 rounded-card bg-card p-3 shadow-raised sm:flex-row sm:justify-end md:bottom-4">
            <Button variant="secondary" onClick={() => setStep("columns")}>
              Back to columns
            </Button>
            <Button loading={pending} disabled={ready.length === 0} onClick={runImport}>
              {ready.length === 1 ? "Import 1 person" : `Import ${ready.length} people`}
            </Button>
          </div>
          {needFixing.length > 0 && (
            <p className="text-label text-muted">
              {needFixing.length} {needFixing.length === 1 ? "row needs" : "rows need"} a fix before importing, or will be skipped.
            </p>
          )}
        </>
      )}

      {step === "done" && (
        <Card>
          <CardHeader title={result ? "Import finished" : "Import undone"} icon={<CircleCheck />} />
          {result && (
            <p className="mb-4 text-body text-ink">
              {result.count === 1 ? "1 person was added." : `${result.count} people were added.`} Check a few profiles. If
              something is wrong, you can undo the whole import.
            </p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <LinkButton href="/people" icon={<Users aria-hidden className="size-5" />}>
              Go to People
            </LinkButton>
            {result && (
              <Button variant="secondary" loading={pending} onClick={undo} icon={<Undo2 aria-hidden className="size-5" />}>
                Undo this import
              </Button>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

/** Shows the first date of birth with the month as a word, so a swapped day and month is easy to spot. */
function DateCheck({ sample, order }: { sample: string; order: DateOrder }) {
  const result = parseDate(sample, order);
  return (
    <p className="mt-3 rounded-control bg-strip p-3 text-body text-ink">
      The first date of birth, <strong>{sample}</strong>, reads as{" "}
      <strong>{result.status === "ok" ? longDate(result.iso) : "a date that is not possible"}</strong>. If that is wrong,
      choose the other order.
    </p>
  );
}
