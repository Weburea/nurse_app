import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Bell, CalendarCheck, ClipboardList, Phone, Plus, Save, Stethoscope, UserRound, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { EmptyState } from "@/components/ui/empty-state";
import { SelectField, TextArea, TextField } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Logo } from "@/components/ui/logo";
import { NumberCard } from "@/components/ui/number-card";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { StatusLabel } from "@/components/ui/status-label";
import { InteractiveDemos } from "./interactive-demos";

export const metadata: Metadata = {
  title: "Design parts",
  robots: { index: false, follow: false },
};

const swatches = [
  { name: "Page", token: "bg-page", hex: "#F4F7FA", border: true },
  { name: "Card", token: "bg-card", hex: "#FFFFFF", border: true },
  { name: "Navy", token: "bg-navy", hex: "#081E3B" },
  { name: "Text", token: "bg-ink", hex: "#0F1B2D" },
  { name: "Muted text", token: "bg-muted", hex: "#4B5768" },
  { name: "Border", token: "bg-line", hex: "#E3E8EF" },
  { name: "Input border", token: "bg-line-strong", hex: "#7D8899" },
  { name: "Orange", token: "bg-brand", hex: "#F75B12" },
  { name: "Orange button", token: "bg-brand-strong", hex: "#C2410C" },
];

const complaints = [
  { value: "headache", label: "Headache" },
  { value: "stomach-ache", label: "Stomach ache" },
  { value: "fever", label: "Fever" },
  { value: "injury", label: "Injury" },
  { value: "other", label: "Other", disabled: true },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} />
      <div className="flex flex-col gap-6">{children}</div>
    </Card>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}

/** Shows every shared part. Only for building the app, never on the live site. */
export default function DesignPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-6 md:gap-6 md:px-6">
      <header className="flex flex-col gap-1">
        <Logo />
        <h1 className="mt-4 text-title font-semibold text-ink">Design parts</h1>
        <p className="text-body text-muted">
          Every shared part in every state. Names are invented. This page is hidden on the live app.
        </p>
      </header>

      <Section title="Colours">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {swatches.map((s) => (
            <li key={s.name} className="flex items-center gap-3">
              <span aria-hidden className={`size-11 shrink-0 rounded-control ${s.token} ${s.border ? "border border-line" : ""}`} />
              <span className="flex flex-col">
                <span className="text-label font-medium">{s.name}</span>
                <span className="text-small text-muted">{s.hex}</span>
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Type">
        <div className="flex flex-col gap-2">
          <p className="text-title font-semibold">Page title, 24px</p>
          <p className="text-card-title font-semibold">Card title, 18px</p>
          <p className="text-body">Body text, 16px. Tobi Sample came in with a headache.</p>
          <p className="text-label text-muted">Label, 14px</p>
          <p className="text-small text-muted">Smallest text, 13px</p>
          <p className="text-number font-semibold tabular-nums">12</p>
        </div>
      </Section>

      <Section title="Logo">
        <Row>
          <Logo />
          <Logo variant="mark" size={48} />
          <Logo variant="mark" size={32} />
          <span className="rounded-card bg-navy p-3">
            <Logo variant="mark" size={48} />
          </span>
        </Row>
      </Section>

      <Section title="Buttons">
        <Row>
          <Button icon={<Save aria-hidden className="size-5" />}>Save visit</Button>
          <Button variant="secondary">Add update</Button>
          <Button variant="quiet">See all</Button>
          <Button variant="danger">Remove visit</Button>
        </Row>
        <Row>
          <Button loading>Saving</Button>
          <Button disabled>Save visit</Button>
          <Button variant="secondary" disabled>
            Add update
          </Button>
        </Row>
        <Button fullWidth icon={<Plus aria-hidden className="size-5" />}>
          New visit
        </Button>
      </Section>

      <Section title="Icon buttons">
        <Row>
          <IconButton label="Reminders" icon={<Bell />} />
          <IconButton label="Reminders due" icon={<Bell />} count={3} />
          <IconButton label="Profile" icon={<UserRound />} tone="navy" />
          <IconButton label="Call parent" icon={<Phone />} disabled />
        </Row>
      </Section>

      <Section title="Inputs">
        <div className="grid gap-5 md:grid-cols-2">
          <TextField id="demo-name" label="Full name" placeholder="For example, Tobi Sample" />
          <TextField id="demo-class" label="Class" hint="As written on the register" defaultValue="Grade 2" />
          <TextField
            id="demo-time"
            label="Time"
            defaultValue="25:10"
            state="error"
            message="Enter a time between 12:00 AM and 11:59 PM"
          />
          <TextField
            id="demo-dose"
            label="Dose"
            defaultValue="5 ml"
            state="unclear"
            message="Check this. The assistant was not sure what was said."
          />
          <TextField id="demo-disabled" label="Entered by" defaultValue="Test Nurse" disabled />
          <SelectField id="demo-place" label="Where it happened" defaultValue="">
            <option value="" disabled>
              Choose a place
            </option>
            <option>Classroom</option>
            <option>Playground</option>
            <option>Sports field</option>
          </SelectField>
        </div>
        <TextArea id="demo-notes" label="What happened" optional placeholder="Describe in your own words" />
      </Section>

      <Section title="Choice chips">
        <ChoiceChips name="demo-complaint" legend="Complaint (pick one)" choices={complaints} defaultValue={["headache"]} />
        <ChoiceChips
          name="demo-actions"
          legend="First aid given (pick any)"
          pick="many"
          choices={[
            { value: "rest", label: "Rested in clinic" },
            { value: "cold", label: "Cold compress" },
            { value: "clean", label: "Cleaned wound" },
          ]}
          defaultValue={["rest", "cold"]}
        />
      </Section>

      <Section title="Status labels">
        <Row>
          <StatusLabel tone="alert">Allergy: Milk</StatusLabel>
          <StatusLabel tone="alert">Overdue</StatusLabel>
          <StatusLabel tone="alert">Consent refused</StatusLabel>
        </Row>
        <Row>
          <StatusLabel tone="waiting">Open</StatusLabel>
          <StatusLabel tone="waiting">Check-back due</StatusLabel>
          <StatusLabel tone="waiting">Not recorded</StatusLabel>
        </Row>
        <Row>
          <StatusLabel tone="good">Closed</StatusLabel>
          <StatusLabel tone="good">Parent informed</StatusLabel>
          <StatusLabel tone="good">Consent given</StatusLabel>
        </Row>
        <Row>
          <StatusLabel tone="info">New</StatusLabel>
          <StatusLabel tone="info">Staff</StatusLabel>
          <StatusLabel tone="neutral">Removed</StatusLabel>
        </Row>
      </Section>

      <Section title="Number cards">
        <p className="text-label text-muted">Sample numbers for this page only. Real screens use the database.</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <NumberCard label="Visits today" value={6} icon={<ClipboardList />} href="/design" />
          <NumberCard label="Still open" value={2} icon={<Stethoscope />} href="/design" />
          <NumberCard label="Check-backs due" value={1} icon={<CalendarCheck />} href="/design" />
          <NumberCard label="Parents to inform" value={0} icon={<Users />} note="4 more than last week" />
        </div>
      </Section>

      <InteractiveDemos />

      <Section title="Empty state">
        <EmptyState
          icon={<ClipboardList />}
          title="No visits yet today"
          text="When someone comes to the clinic, log it here by tapping New visit or using the microphone."
          action={<Button icon={<Plus aria-hidden className="size-5" />}>New visit</Button>}
        />
      </Section>

      <Section title="Skeleton">
        <Loading label="Loading today's visits">
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <Skeleton key={n} className="h-28 rounded-card" />
              ))}
            </div>
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        </Loading>
      </Section>
    </main>
  );
}
