import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ClipboardList, FileText, HeartPulse, Mail, Phone, Pill, Plus, Users } from "lucide-react";
import { z } from "zod";
import { AppLoading } from "@/components/app-loading";
import { PageHeader } from "@/components/page-header";
import { HealthAlerts } from "@/components/people/health-alerts";
import { LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { StatusLabel, type StatusTone } from "@/components/ui/status-label";
import { requireUser } from "@/lib/auth/session";
import { getPersonProfile } from "@/lib/db/people";
import {
  ageInYears,
  CONSENT_WORDS,
  formatDateOnly,
  NOT_RECORDED,
  recorded,
  vaccinesText,
  type ConsentAnswer,
} from "@/lib/people/display";
import { formatDateTime } from "@/lib/time";
import { LeftButton } from "./left-button";

export const metadata: Metadata = { title: "Profile" };

const MENSTRUATION_WORDS: Record<string, string> = { yes: "Yes", no: "No", not_applicable: "Not applicable" };

const CONSENT_TONE: Record<ConsentAnswer, StatusTone> = { allowed: "good", refused: "alert", not_recorded: "waiting" };

export default function PersonPage({ params }: PageProps<"/people/[id]">) {
  return (
    <Suspense fallback={<AppLoading />}>
      <Profile params={params} />
    </Suspense>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-label text-muted">{label}</dt>
      <dd className={value === NOT_RECORDED ? "text-body text-waiting" : "text-body text-ink"}>{value}</dd>
    </div>
  );
}

async function Profile({ params }: { params: PageProps<"/people/[id]">["params"] }) {
  const { id } = await params;
  const personId = z.guid().safeParse(id);
  if (!personId.success) notFound();

  const viewer = await requireUser();
  const p = await getPersonProfile(viewer, personId.data);
  if (!p) notFound();

  const age = ageInYears(p.dateOfBirth);
  const who = p.kind === "staff" ? "Staff" : (p.className ?? "Pupil, class not recorded");

  return (
    <>
      <PageHeader
        title={p.fullName}
        intro={`${who}${age !== null ? `, ${age} years old` : ""}`}
        action={
          <div className="flex flex-col gap-2 sm:flex-row">
            {p.active && (
              <LinkButton href={`/visits/new?person=${p.id}`} icon={<Plus aria-hidden className="size-5" />}>
                New visit
              </LinkButton>
            )}
            <LinkButton href={`/people/${p.id}/edit`} variant="secondary">
              Edit
            </LinkButton>
          </div>
        }
      />
      {!p.active && (
        <p className="rounded-card bg-strip p-3 text-body text-muted">
          <StatusLabel tone="neutral">Left</StatusLabel> Marked as left. Hidden from lists, records kept.
        </p>
      )}

      {/* Always first, in the same place: allergies and conditions. */}
      <HealthAlerts allergyStatus={p.allergyStatus} allergies={p.allergies} conditions={p.conditions} />

      <div className="grid gap-4 md:grid-cols-2 md:gap-6">
        <Card>
          <CardHeader title="Health details" icon={<HeartPulse />} />
          <dl className="grid grid-cols-2 gap-4">
            <Detail label="Date of birth" value={formatDateOnly(p.dateOfBirth)} />
            <Detail label="Sex" value={p.sex === "F" ? "Female" : p.sex === "M" ? "Male" : NOT_RECORDED} />
            <Detail label="Blood group" value={p.bloodGroup === "unknown" ? "Not known (parent's answer)" : recorded(p.bloodGroup)} />
            <Detail label="Genotype" value={recorded(p.genotype)} />
            <div className="col-span-2">
              <Detail label="Prescription medicines" value={recorded(p.prescriptions)} />
            </div>
            <div className="col-span-2">
              <Detail label="Past surgery" value={recorded(p.surgeries)} />
            </div>
            <div className="col-span-2">
              <Detail label="Dietary needs" value={recorded(p.dietaryNeeds)} />
            </div>
            <div className="col-span-2">
              <Detail label="Mobility" value={recorded(p.mobilityNeeds)} />
            </div>
            <div className="col-span-2">
              <Detail label="Immunisations" value={vaccinesText(p.vaccines)} />
            </div>
            {p.kind === "pupil" && (
              <div className="col-span-2">
                <Detail label="Has started menstruating" value={MENSTRUATION_WORDS[p.menstruation ?? ""] ?? NOT_RECORDED} />
              </div>
            )}
            {p.allergyNotes && (
              <div className="col-span-2">
                <Detail label="Parent's own words about allergies" value={p.allergyNotes} />
              </div>
            )}
          </dl>
        </Card>

        <Card>
          <CardHeader title="Parent form" icon={<FileText />} />
          <dl className="grid grid-cols-2 gap-4">
            <Detail label="Form sent" value={p.parentFormAt ? formatDateTime(p.parentFormAt) : NOT_RECORDED} />
            <Detail
              label="School agreements"
              value={p.agreementsAccepted === null ? NOT_RECORDED : p.agreementsAccepted ? "All accepted" : "Not all accepted"}
            />
            <Detail label="Notebook number" value={recorded(p.notebookNumber)} />
          </dl>
        </Card>

        <Card>
          <CardHeader title="Contacts" icon={<Users />} />
          {p.contacts.length === 0 ? (
            <p className="text-body text-waiting">{NOT_RECORDED}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {p.contacts.map((c) => (
                <li key={c.id} className="flex flex-col gap-1 rounded-control bg-strip p-3">
                  <p className="text-body font-semibold text-ink">
                    {c.fullName}
                    {c.relation ? <span className="font-normal text-muted"> ({c.relation})</span> : null}
                    {c.isPrimary ? (
                      <span className="ml-2">
                        <StatusLabel tone="info">Main contact</StatusLabel>
                      </span>
                    ) : null}
                  </p>
                  {c.phone && (
                    <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="flex min-h-11 items-center gap-2 text-body text-navy underline underline-offset-4">
                      <Phone aria-hidden className="size-4" />
                      {c.phone}
                    </a>
                  )}
                  {c.email && (
                    <a href={`mailto:${c.email}`} className="flex min-h-11 items-center gap-2 text-body text-navy underline underline-offset-4">
                      <Mail aria-hidden className="size-4" />
                      {c.email}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title={`Medicine consent, ${p.schoolYear}`} icon={<Pill />} />
          <ul className="flex flex-col gap-3">
            {[...p.consents, ...p.otherConsents].map((c) => (
              <li key={c.medicine} className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-body text-ink">{c.medicine}</span>
                <StatusLabel tone={CONSENT_TONE[c.answer]}>{CONSENT_WORDS[c.answer]}</StatusLabel>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Past visits" icon={<ClipboardList />} />
          {p.visits.length === 0 ? (
            <p className="text-body text-muted">No visits logged yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {p.visits.map((visit) => (
                <li key={visit.id} className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-strip p-3">
                  <span className="flex flex-col">
                    <span className="text-body font-semibold text-ink">{visit.complaint}</span>
                    <span className="text-label text-muted">{formatDateTime(visit.occurredAt)}</span>
                  </span>
                  <StatusLabel tone={visit.status === "open" ? "waiting" : "good"}>
                    {visit.status === "open" ? "Open" : "Closed"}
                  </StatusLabel>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="flex flex-wrap gap-2">
        <LeftButton personId={p.id} name={p.fullName} active={p.active} />
      </div>
    </>
  );
}
