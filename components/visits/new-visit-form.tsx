"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CircleAlert, CircleCheck, Plus, Save, TriangleAlert, UserRound, WifiOff } from "lucide-react";
import { createVisitAction, visitPersonAction } from "@/app/(app)/visits/new/actions";
import { HealthAlerts } from "@/components/people/health-alerts";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { TextArea, TextField } from "@/components/ui/field";
import type { QuickChoices } from "@/lib/db/quick-choices";
import type { VisitPerson } from "@/lib/db/visits";
import { joinChoices, type VisitFormValues } from "@/lib/visits/form";
import { checkTime, formatWhen, fromLagos, lagosParts } from "@/lib/visits/rules";
import { PersonPicker } from "./person-picker";

type TimeChoice = "now" | "10" | "30" | "60" | "custom";
type Step = "form" | "review" | "saved";

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

function blankForm(personId: string): VisitFormValues {
  return {
    personId,
    occurredAt: "",
    complaints: [],
    otherComplaint: "",
    place: "",
    cause: "",
    firstAid: [],
    followUp: [],
    temperature: "",
    description: "",
    parentInformed: false,
    checkBack: "not_chosen",
    timeConfirmed: false,
  };
}

/**
 * Everything typed lives only in this page's memory: never saved on the device,
 * so no health details are left behind. If the connection drops, it stays here
 * until the save works.
 */
export function NewVisitForm({ choices, initialPerson }: { choices: QuickChoices; initialPerson: VisitPerson | null }) {
  const router = useRouter();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [person, setPerson] = useState<VisitPerson | null>(initialPerson);
  const [v, setV] = useState<VisitFormValues>(blankForm(initialPerson?.id ?? ""));
  const [timeChoice, setTimeChoice] = useState<TimeChoice>("now");
  const [customDate, setCustomDate] = useState(() => lagosParts(new Date()).date);
  const [customTime, setCustomTime] = useState(() => lagosParts(new Date()).time);
  const [step, setStep] = useState<Step>("form");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notSaved, setNotSaved] = useState<string>();
  const [savedId, setSavedId] = useState<string>();
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof VisitFormValues>(key: K, value: VisitFormValues[K]) => setV((prev) => ({ ...prev, [key]: value }));
  const labels = (list: keyof QuickChoices) => choices[list].map((c) => ({ value: c.label, label: c.label }));

  function pick(id: string) {
    startTransition(async () => {
      const found = await visitPersonAction(id).catch(() => null);
      if (!found) return setNotSaved("That person could not be opened. Check the connection and try again.");
      setPerson(found);
      set("personId", found.id);
      setNotSaved(undefined);
    });
  }

  /** The visit time, worked out when she moves to Review, so "Now" means now. */
  function resolveTime(): Date | null {
    if (timeChoice === "custom") return fromLagos(customDate, customTime);
    const minutesAgo = timeChoice === "now" ? 0 : Number(timeChoice);
    return new Date(Date.now() - minutesAgo * 60 * 1000);
  }

  function toReview() {
    const at = resolveTime();
    const problems: Record<string, string> = {};
    if (!person) problems.personId = "Choose who came to the clinic.";
    if (v.complaints.length === 0 && !v.otherComplaint.trim()) problems.complaints = "Choose or type what is wrong.";
    if (!at) problems.occurredAt = "Choose a date and time.";
    if (v.temperature.trim() && !/^\d{2}(\.\d)?$/.test(v.temperature.trim())) problems.temperature = "Enter a temperature like 37.8";
    setErrors(problems);
    if (Object.keys(problems).length || !at) return window.scrollTo({ top: 0, behavior: "smooth" });
    setV((prev) => ({ ...prev, occurredAt: at.toISOString(), timeConfirmed: false }));
    setStep("review");
    window.scrollTo({ top: 0 });
  }

  function save() {
    setNotSaved(undefined);
    startTransition(async () => {
      try {
        const result = await createVisitAction(v);
        if (result.status === "saved") {
          setSavedId(result.id);
          setStep("saved");
          router.refresh();
          return;
        }
        if (result.status === "confirm-time") return setNotSaved("Please confirm the time below before saving.");
        if (result.status === "person-not-found") return setNotSaved("This person is no longer on the lists. They may have been marked as left.");
        setErrors(result.errors);
        setStep("form");
      } catch {
        // Usually the internet. Everything she entered is still on this screen.
        setNotSaved("Not saved yet. The connection dropped. Your entries are still here. Check the internet, then tap Save again.");
      }
    });
  }

  function startAgain() {
    setPerson(null);
    setV(blankForm(""));
    setTimeChoice("now");
    setErrors({});
    setSavedId(undefined);
    setStep("form");
  }

  const offlineBanner = !online && step !== "saved" && (
    <p role="status" className="flex items-start gap-2 rounded-card bg-waiting-soft p-4 text-body font-medium text-waiting">
      <WifiOff aria-hidden className="mt-0.5 size-5 shrink-0" />
      No internet connection. Keep going: your entries stay on this screen, but nothing is saved until the connection is back.
    </p>
  );
  const notSavedBanner = notSaved && (
    <p role="alert" className="flex items-start gap-2 rounded-card bg-alert-soft p-4 text-body font-medium text-alert">
      <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
      {notSaved}
    </p>
  );

  if (step === "saved" && person) {
    return (
      <Card>
        <CardHeader title="Visit saved" icon={<CircleCheck />} />
        <p className="mb-5 text-body text-ink">
          {person.fullName}, {formatWhen(new Date(v.occurredAt))}: {joinChoices(v.complaints, v.otherComplaint)}.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button onClick={startAgain} icon={<Plus aria-hidden className="size-5" />}>
            Log another visit
          </Button>
          <LinkButton href={`/people/${person.id}`} variant="secondary" icon={<UserRound aria-hidden className="size-5" />}>
            Open {person.fullName.split(" ")[0]}&apos;s profile
          </LinkButton>
          <LinkButton href="/today" variant="quiet">
            Go to Today
          </LinkButton>
        </div>
        <p className="sr-only" aria-live="polite">{`Saved visit ${savedId ?? ""}`}</p>
      </Card>
    );
  }

  if (step === "review" && person) {
    const at = new Date(v.occurredAt);
    const time = checkTime(at);
    const needsConfirm = time.future || time.outsideHours;
    const rows: [string, string | null][] = [
      ["When", formatWhen(at)],
      ["Complaint", joinChoices(v.complaints, v.otherComplaint)],
      ["Where", v.place || null],
      ["Cause", v.cause || null],
      ["First aid", joinChoices(v.firstAid)],
      ["Temperature", v.temperature ? `${v.temperature} °C` : null],
      ["Notes", v.description.trim() || null],
      ["Follow-up", joinChoices(v.followUp)],
      ["Parent informed", v.parentInformed ? "Yes, now" : "Not yet"],
      ["Check-back", v.checkBack === "not_needed" ? "No check-back needed" : "Not decided yet"],
    ];

    return (
      <div className="flex flex-col gap-4 md:gap-6">
        {offlineBanner}
        {notSavedBanner}
        <HealthAlerts allergyStatus={person.allergyStatus} allergies={person.allergies} conditions={person.conditions} />
        <Card>
          <CardHeader title={`Check before saving: ${person.fullName}`} />
          <dl className="flex flex-col gap-3">
            {rows.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-0.5 border-b border-line pb-3 last:border-0 last:pb-0">
                <dt className="text-label text-muted">{label}</dt>
                <dd className={value ? "text-body text-ink whitespace-pre-line" : "text-body text-muted"}>{value ?? "Not recorded"}</dd>
              </div>
            ))}
          </dl>
        </Card>
        {needsConfirm && (
          <section role="alert" className="flex flex-col gap-3 rounded-card border-l-4 border-waiting bg-waiting-soft p-4 text-waiting">
            <p className="flex items-start gap-2 text-body font-semibold">
              <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
              {time.future
                ? "This time is in the future."
                : "This time is outside school hours (8:00 AM to 3:30 PM, Monday to Friday)."}
            </p>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body text-ink">
              <input
                type="checkbox"
                className="size-5 accent-navy"
                checked={v.timeConfirmed}
                onChange={(e) => set("timeConfirmed", e.currentTarget.checked)}
              />
              Yes, this time is right
            </label>
          </section>
        )}
        <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 flex flex-col-reverse gap-2 rounded-card bg-card p-3 shadow-raised sm:flex-row sm:justify-end md:bottom-4">
          <Button variant="secondary" onClick={() => setStep("form")} icon={<ArrowLeft aria-hidden className="size-5" />}>
            Back to edit
          </Button>
          <Button loading={pending} disabled={needsConfirm && !v.timeConfirmed} onClick={save} icon={<Save aria-hidden className="size-5" />}>
            {pending ? "Saving" : "Save visit"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      {offlineBanner}
      {notSavedBanner}

      <Card>
        <CardHeader title="Who came in?" />
        {person ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-card-title font-semibold text-ink">
                {person.fullName}{" "}
                <span className="text-body font-normal text-muted">
                  ({person.kind === "staff" ? "Staff" : (person.className ?? "Pupil")})
                </span>
              </p>
              <Button variant="quiet" onClick={() => setPerson(null)}>
                Change person
              </Button>
            </div>
            {/* Allergies and conditions, as soon as she is chosen. */}
            <HealthAlerts allergyStatus={person.allergyStatus} allergies={person.allergies} conditions={person.conditions} />
          </div>
        ) : (
          <>
            <PersonPicker onPick={pick} />
            {errors.personId && <p className="mt-2 text-label font-medium text-alert">{errors.personId}</p>}
          </>
        )}
      </Card>

      <Card>
        <CardHeader title="What is wrong?" />
        <div className="flex flex-col gap-4">
          <ChoiceChips name="complaints" legend="Tap all that apply" pick="many" choices={labels("complaint")} value={v.complaints} onChange={(list) => set("complaints", list)} />
          <TextField
            id="otherComplaint"
            label="Something else"
            optional
            value={v.otherComplaint}
            onChange={(e) => set("otherComplaint", e.currentTarget.value)}
            state={errors.complaints ? "error" : "normal"}
            message={errors.complaints}
          />
        </div>
      </Card>

      <Card>
        <CardHeader title="Where and why" />
        <div className="flex flex-col gap-5">
          <ChoiceChips name="place" legend="Where it happened" choices={labels("place")} value={v.place ? [v.place] : []} onChange={([p]) => set("place", p ?? "")} />
          <ChoiceChips name="cause" legend="Cause" choices={labels("cause")} value={v.cause ? [v.cause] : []} onChange={([c]) => set("cause", c ?? "")} />
          {(v.place || v.cause) && (
            <Button variant="quiet" className="self-start" onClick={() => setV((prev) => ({ ...prev, place: "", cause: "" }))}>
              Clear place and cause
            </Button>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="First aid given" />
        <ChoiceChips name="firstAid" legend="Tap all that apply" pick="many" choices={labels("first_aid")} value={v.firstAid} onChange={(list) => set("firstAid", list)} />
        <p className="mt-3 text-label text-muted">Medicines are recorded with their own check in a later update.</p>
      </Card>

      <Card>
        <CardHeader title="Details" />
        <div className="flex flex-col gap-5">
          <TextField
            id="temperature"
            label="Temperature (°C)"
            optional
            inputMode="decimal"
            placeholder="For example 37.8"
            value={v.temperature}
            onChange={(e) => set("temperature", e.currentTarget.value)}
            state={errors.temperature ? "error" : "normal"}
            message={errors.temperature}
          />
          <TextArea
            id="description"
            label="What happened, in your words"
            optional
            rows={3}
            value={v.description}
            onChange={(e) => set("description", e.currentTarget.value)}
            state={errors.description ? "error" : "normal"}
            message={errors.description}
          />
        </div>
      </Card>

      <Card>
        <CardHeader title="When" />
        <ChoiceChips
          name="when"
          legend="Time of the visit"
          choices={[
            { value: "now", label: "Now" },
            { value: "10", label: "10 minutes ago" },
            { value: "30", label: "30 minutes ago" },
            { value: "60", label: "1 hour ago" },
            { value: "custom", label: "Choose time" },
          ]}
          value={[timeChoice]}
          onChange={([t]) => setTimeChoice((t as TimeChoice) ?? "now")}
        />
        {timeChoice === "custom" && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <TextField id="visit-date" label="Date" type="date" value={customDate} onChange={(e) => setCustomDate(e.currentTarget.value)} />
            <TextField
              id="visit-time"
              label="Time"
              type="time"
              value={customTime}
              onChange={(e) => setCustomTime(e.currentTarget.value)}
              state={errors.occurredAt ? "error" : "normal"}
              message={errors.occurredAt}
            />
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title="After" />
        <div className="flex flex-col gap-5">
          <ChoiceChips name="followUp" legend="Follow-up" pick="many" choices={labels("follow_up")} value={v.followUp} onChange={(list) => set("followUp", list)} />
          <label className="flex min-h-11 cursor-pointer items-center gap-3 self-start text-body text-ink">
            <input type="checkbox" className="size-5 accent-navy" checked={v.parentInformed} onChange={(e) => set("parentInformed", e.currentTarget.checked)} />
            Parent informed now
          </label>
          <ChoiceChips
            name="checkBack"
            legend="Check back on them?"
            choices={[
              { value: "not_needed", label: "No check-back needed" },
              { value: "not_chosen", label: "Decide later" },
            ]}
            value={[v.checkBack]}
            onChange={([c]) => set("checkBack", c === "not_needed" ? "not_needed" : "not_chosen")}
          />
          <p className="text-label text-muted">Check-back reminders at a set time arrive in a later update.</p>
        </div>
      </Card>

      <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 flex justify-end rounded-card bg-card p-3 shadow-raised md:bottom-4">
        <Button fullWidth onClick={toReview} disabled={pending} className="sm:w-auto">
          Review
        </Button>
      </div>
    </div>
  );
}
