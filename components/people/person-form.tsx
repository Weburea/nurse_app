"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleAlert, Plus, Save, Trash2, TriangleAlert } from "lucide-react";
import { checkNameAction, savePersonAction } from "@/app/(app)/people/actions";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { SelectField, TextArea, TextField } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { useToast } from "@/components/ui/toast";
import type { LookAlike } from "@/lib/db/people";
import { CONSENT_MEDICINES, CONSENT_WORDS, type ConsentAnswer } from "@/lib/people/display";
import { BLOOD_GROUPS, GENOTYPES, VACCINES, type PersonFormValues } from "@/lib/people/form";

type Props = {
  personId: string | null;
  initial: PersonFormValues;
  schoolYear: string;
};


export function PersonForm({ personId, initial, schoolYear }: Props) {
  const router = useRouter();
  const showToast = useToast();
  const [v, setV] = useState<PersonFormValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [lookAlikes, setLookAlikes] = useState<LookAlike[]>([]);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof PersonFormValues>(key: K, value: PersonFormValues[K]) =>
    setV((prev) => ({ ...prev, [key]: value }));
  const err = (path: string) => errors[path];
  const fieldState = (path: string) => (errors[path] ? ("error" as const) : ("normal" as const));

  function checkName() {
    if (v.fullName.trim().length < 2) return;
    startTransition(async () => setLookAlikes(await checkNameAction(v.fullName, personId)));
  }

  function save() {
    startTransition(async () => {
      const result = await savePersonAction(personId, v);
      if (result.status === "saved") {
        showToast({ message: personId ? "Changes saved" : "Person added" });
        router.push(`/people/${result.id}`);
        router.refresh();
        return;
      }
      if (result.status === "invalid") {
        setErrors(result.errors);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (result.status === "look-alikes") {
        setErrors({});
        setLookAlikes(result.lookAlikes);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      setErrors({ form: "This person could not be found. They may have been changed elsewhere." });
    });
  }

  const unconfirmed = lookAlikes.filter((p) => !v.confirmedDifferent.includes(p.id));
  const errorCount = Object.keys(errors).length;

  return (
    <form
      noValidate
      className="flex flex-col gap-4 md:gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {errorCount > 0 && (
        <p role="alert" className="flex items-start gap-2 rounded-card bg-alert-soft p-4 text-body font-medium text-alert">
          <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          {errors.form ?? "Some details need checking. They are marked in red below."}
        </p>
      )}

      {lookAlikes.length > 0 && (
        <section role="alert" className="flex flex-col gap-3 rounded-card border-l-4 border-waiting bg-waiting-soft p-4 text-waiting">
          <p className="flex items-start gap-2 text-body font-semibold">
            <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
            {lookAlikes.length === 1 ? "Someone with a similar name is already here." : "People with similar names are already here."}
            {" "}Check it is not the same person.
          </p>
          <ul className="flex flex-col gap-2">
            {lookAlikes.map((p) => (
              <li key={p.id} className="flex flex-col gap-1 rounded-control bg-card p-3 text-ink">
                <Link href={`/people/${p.id}`} className="text-body font-semibold text-navy underline underline-offset-4">
                  {p.fullName}
                </Link>
                <span className="text-label text-muted">
                  {p.kind === "staff" ? "Staff" : (p.className ?? "Pupil")}
                  {p.active ? "" : ", has left"}
                </span>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-label">
                  <input
                    type="checkbox"
                    className="size-5 accent-navy"
                    checked={v.confirmedDifferent.includes(p.id)}
                    onChange={(e) =>
                      set(
                        "confirmedDifferent",
                        e.currentTarget.checked
                          ? [...v.confirmedDifferent, p.id]
                          : v.confirmedDifferent.filter((id) => id !== p.id),
                      )
                    }
                  />
                  This is a different person
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Card>
        <CardHeader title="Who" />
        <div className="flex flex-col gap-5">
          <ChoiceChips
            name="kind"
            legend="Pupil or staff"
            choices={[
              { value: "pupil", label: "Pupil" },
              { value: "staff", label: "Staff" },
            ]}
            value={[v.kind]}
            onChange={([k]) => set("kind", k === "staff" ? "staff" : "pupil")}
          />
          <TextField
            id="fullName"
            label="Full name"
            autoComplete="off"
            value={v.fullName}
            onChange={(e) => set("fullName", e.currentTarget.value)}
            onBlur={checkName}
            state={fieldState("fullName")}
            message={err("fullName")}
          />
          {v.kind === "pupil" && (
            <TextField
              id="className"
              label="Class"
              optional
              hint="As written on the register, for example Toddler Class"
              value={v.className}
              onChange={(e) => set("className", e.currentTarget.value)}
              state={fieldState("className")}
              message={err("className")}
            />
          )}
          <ChoiceChips
            name="sex"
            legend="Sex"
            choices={[
              { value: "F", label: "Female" },
              { value: "M", label: "Male" },
              { value: "", label: "Not recorded" },
            ]}
            value={[v.sex ?? ""]}
            onChange={([s]) => set("sex", s === "F" || s === "M" ? s : "")}
          />
          <TextField
            id="dateOfBirth"
            label="Date of birth"
            type="date"
            optional
            value={v.dateOfBirth ?? ""}
            onChange={(e) => set("dateOfBirth", e.currentTarget.value)}
            state={fieldState("dateOfBirth")}
            message={err("dateOfBirth")}
          />
          <TextField
            id="notebookNumber"
            label="Notebook number"
            optional
            hint="The serial number from the old paper notebook, if there is one"
            value={v.notebookNumber ?? ""}
            onChange={(e) => set("notebookNumber", e.currentTarget.value)}
            state={fieldState("notebookNumber")}
            message={err("notebookNumber")}
          />
        </div>
      </Card>

      <Card>
        <CardHeader title="Allergies" />
        <div className="flex flex-col gap-4">
          <ChoiceChips
            name="allergyStatus"
            legend="What is recorded?"
            choices={[
              { value: "not_recorded", label: "Not recorded" },
              { value: "none", label: "None" },
              { value: "listed", label: "Has allergies" },
            ]}
            value={[v.allergyStatus]}
            onChange={([s]) => {
              const status = s === "none" || s === "listed" ? s : "not_recorded";
              setV((prev) => ({
                ...prev,
                allergyStatus: status,
                allergies:
                  status === "listed"
                    ? prev.allergies.length
                      ? prev.allergies
                      : [{ substance: "", reaction: "" }]
                    : [],
              }));
            }}
          />
          <p className="text-label text-muted">
            Choose None only if the parent or staff member said there are none. If nobody has said, leave Not recorded.
          </p>
          {v.allergyStatus === "listed" && (
            <div className="flex flex-col gap-3">
              {v.allergies.map((a, i) => (
                <div key={a.id ?? `new-${i}`} className="flex flex-col gap-3 rounded-control bg-strip p-3 md:flex-row md:items-start">
                  <div className="flex-1">
                    <TextField
                      id={`allergy-${i}`}
                      label="Allergic to"
                      value={a.substance}
                      onChange={(e) => {
                        const value = e.currentTarget.value;
                        set("allergies", v.allergies.map((x, j) => (j === i ? { ...x, substance: value } : x)));
                      }}
                      state={fieldState(`allergies.${i}.substance`)}
                      message={err(`allergies.${i}.substance`)}
                    />
                  </div>
                  <div className="flex-1">
                    <TextField
                      id={`reaction-${i}`}
                      label="Reaction"
                      optional
                      value={a.reaction ?? ""}
                      onChange={(e) => {
                        const value = e.currentTarget.value;
                        set("allergies", v.allergies.map((x, j) => (j === i ? { ...x, reaction: value } : x)));
                      }}
                    />
                  </div>
                  <IconButton
                    label={`Remove ${a.substance || "this allergy"}`}
                    icon={<Trash2 />}
                    className="self-end md:mt-7"
                    onClick={() => set("allergies", v.allergies.filter((_, j) => j !== i))}
                  />
                </div>
              ))}
              {err("allergies") && (
                <p role="alert" className="text-label font-medium text-alert">
                  {err("allergies")}
                </p>
              )}
              <Button
                variant="secondary"
                icon={<Plus aria-hidden className="size-5" />}
                onClick={() => set("allergies", [...v.allergies, { substance: "", reaction: "" }])}
              >
                Add another allergy
              </Button>
            </div>
          )}
          <TextArea
            id="allergyNotes"
            label="Parent's own words about allergies"
            optional
            rows={2}
            hint="As written on the parent form, including any treatment they mention"
            value={v.allergyNotes ?? ""}
            onChange={(e) => set("allergyNotes", e.currentTarget.value)}
            state={fieldState("allergyNotes")}
            message={err("allergyNotes")}
          />
        </div>
      </Card>

      <Card>
        <CardHeader title="Health" />
        <div className="flex flex-col gap-5">
          <TextArea
            id="conditions"
            label="Conditions"
            optional
            rows={3}
            hint="For example asthma, sickle cell, epilepsy. Write None if they said none. Leave blank if not recorded."
            value={v.conditions ?? ""}
            onChange={(e) => set("conditions", e.currentTarget.value)}
            state={fieldState("conditions")}
            message={err("conditions")}
          />
          <div className="grid gap-5 md:grid-cols-2">
            <SelectField
              id="bloodGroup"
              label="Blood group"
              value={v.bloodGroup ?? ""}
              onChange={(e) => set("bloodGroup", e.currentTarget.value as PersonFormValues["bloodGroup"])}
            >
              <option value="">Not recorded</option>
              {BLOOD_GROUPS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
              <option value="unknown">Not known (the parent&apos;s answer)</option>
            </SelectField>
            <SelectField
              id="genotype"
              label="Genotype"
              value={v.genotype ?? ""}
              onChange={(e) => set("genotype", e.currentTarget.value as PersonFormValues["genotype"])}
            >
              <option value="">Not recorded</option>
              {GENOTYPES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </SelectField>
          </div>
          <TextArea
            id="surgeries"
            label="Past surgery"
            optional
            rows={2}
            value={v.surgeries ?? ""}
            onChange={(e) => set("surgeries", e.currentTarget.value)}
            state={fieldState("surgeries")}
            message={err("surgeries")}
          />
          <TextArea
            id="dietaryNeeds"
            label="Dietary needs"
            optional
            rows={2}
            value={v.dietaryNeeds ?? ""}
            onChange={(e) => set("dietaryNeeds", e.currentTarget.value)}
            state={fieldState("dietaryNeeds")}
            message={err("dietaryNeeds")}
          />
          <TextArea
            id="prescriptions"
            label="Prescription medicines"
            optional
            rows={2}
            hint="Medicines they already take, and what for. Write None if they said none."
            value={v.prescriptions ?? ""}
            onChange={(e) => set("prescriptions", e.currentTarget.value)}
            state={fieldState("prescriptions")}
            message={err("prescriptions")}
          />
          <TextArea
            id="mobilityNeeds"
            label="Mobility"
            optional
            rows={2}
            hint="Anything that could slow them down in an evacuation. Write None if they said none."
            value={v.mobilityNeeds ?? ""}
            onChange={(e) => set("mobilityNeeds", e.currentTarget.value)}
            state={fieldState("mobilityNeeds")}
            message={err("mobilityNeeds")}
          />
          {v.kind === "pupil" && (
            <ChoiceChips
              name="menstruation"
              legend="Has started menstruating"
              choices={[
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
                { value: "not_applicable", label: "Not applicable" },
                { value: "", label: "Not recorded" },
              ]}
              value={[v.menstruation ?? ""]}
              onChange={([m]) => set("menstruation", m === "yes" || m === "no" || m === "not_applicable" ? m : "")}
            />
          )}
          <ChoiceChips
            name="vaccinesRecorded"
            legend="Immunisations"
            choices={[
              { value: "not_recorded", label: "Not recorded" },
              { value: "none", label: "None" },
              { value: "some", label: "Choose which" },
            ]}
            value={[v.vaccines === null ? "not_recorded" : v.vaccines.length === 0 ? "none" : "some"]}
            onChange={([choice]) =>
              set("vaccines", choice === "not_recorded" ? null : choice === "none" ? [] : v.vaccines?.length ? v.vaccines : ["Polio"])
            }
          />
          {v.vaccines !== null && v.vaccines.length > 0 && (
            <ChoiceChips
              name="vaccines"
              legend="Which immunisations"
              hideLegend
              pick="many"
              // Our list, plus any other names written on the parent form.
              choices={[...VACCINES, ...v.vaccines.filter((x) => !(VACCINES as readonly string[]).includes(x))].map((x) => ({
                value: x,
                label: x,
              }))}
              value={v.vaccines}
              onChange={(list) => set("vaccines", list)}
            />
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="Contacts" />
        <div className="flex flex-col gap-3">
          {v.contacts.length === 0 && <p className="text-body text-muted">No contacts recorded.</p>}
          {v.contacts.map((c, i) => {
            const update = (patch: Partial<typeof c>) =>
              set("contacts", v.contacts.map((x, j) => (j === i ? { ...x, ...patch } : x)));
            return (
              <div key={c.id ?? `new-${i}`} className="flex flex-col gap-4 rounded-control bg-strip p-3">
                <div className="grid gap-4 md:grid-cols-2">
                  <TextField
                    id={`contact-name-${i}`}
                    label="Name"
                    value={c.fullName}
                    onChange={(e) => update({ fullName: e.currentTarget.value })}
                    state={fieldState(`contacts.${i}.fullName`)}
                    message={err(`contacts.${i}.fullName`)}
                  />
                  <TextField
                    id={`contact-relation-${i}`}
                    label="Relation"
                    optional
                    hint="For example Mother, Father, Guardian"
                    value={c.relation ?? ""}
                    onChange={(e) => update({ relation: e.currentTarget.value })}
                  />
                  <TextField
                    id={`contact-phone-${i}`}
                    label="Phone"
                    type="tel"
                    inputMode="tel"
                    value={c.phone}
                    onChange={(e) => update({ phone: e.currentTarget.value })}
                    state={fieldState(`contacts.${i}.phone`)}
                    message={err(`contacts.${i}.phone`)}
                  />
                  <TextField
                    id={`contact-email-${i}`}
                    label="Email"
                    type="email"
                    inputMode="email"
                    value={c.email}
                    onChange={(e) => update({ email: e.currentTarget.value })}
                    state={fieldState(`contacts.${i}.email`)}
                    message={err(`contacts.${i}.email`)}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 text-label text-ink">
                    <input
                      type="radio"
                      name="primaryContact"
                      className="size-5 accent-navy"
                      checked={c.isPrimary}
                      onChange={() => set("contacts", v.contacts.map((x, j) => ({ ...x, isPrimary: j === i })))}
                    />
                    Main contact
                  </label>
                  <Button variant="quiet" onClick={() => set("contacts", v.contacts.filter((_, j) => j !== i))}>
                    Remove contact
                  </Button>
                </div>
              </div>
            );
          })}
          {v.contacts.length < 5 && (
            <Button
              variant="secondary"
              icon={<Plus aria-hidden className="size-5" />}
              onClick={() =>
                set("contacts", [
                  ...v.contacts,
                  { fullName: "", relation: "", phone: "", email: "", isPrimary: v.contacts.length === 0 },
                ])
              }
            >
              Add contact
            </Button>
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title={`Medicine consent for ${schoolYear}`} />
        <p className="mb-4 text-label text-muted">
          From the parent form. Leave Not recorded if the parent has not answered this school year.
        </p>
        <div className="flex flex-col gap-5">
          {CONSENT_MEDICINES.map((medicine) => (
            <ChoiceChips
              key={medicine}
              name={`consent-${medicine}`}
              legend={medicine}
              choices={(["allowed", "refused", "not_recorded"] as ConsentAnswer[]).map((a) => ({
                value: a,
                label: CONSENT_WORDS[a],
              }))}
              value={[v.consents[medicine] ?? "not_recorded"]}
              onChange={([a]) =>
                set("consents", { ...v.consents, [medicine]: (a ?? "not_recorded") as ConsentAnswer })
              }
            />
          ))}
        </div>
      </Card>

      <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 flex flex-col-reverse gap-2 rounded-card bg-card p-3 shadow-raised sm:flex-row sm:justify-end md:bottom-4">
        <LinkButton href={personId ? `/people/${personId}` : "/people"} variant="secondary">
          Cancel
        </LinkButton>
        {unconfirmed.length > 0 && (
          <p className="self-center text-label text-waiting">Check the similar names above before saving.</p>
        )}
        <Button type="submit" loading={pending} icon={<Save aria-hidden className="size-5" />}>
          {personId ? "Save changes" : "Add person"}
        </Button>
      </div>
    </form>
  );
}
