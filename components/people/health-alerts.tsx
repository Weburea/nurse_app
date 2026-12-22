import { CircleAlert, CircleCheck, CircleHelp, HeartPulse } from "lucide-react";
import { allergySummary, NOT_RECORDED } from "@/lib/people/display";
import { cn } from "@/lib/cn";

type HealthAlertsProps = {
  allergyStatus: string;
  allergies: { substance: string; reaction: string | null }[];
  conditions: string | null;
};

const TONES = {
  alert: "bg-alert-soft text-alert border-alert",
  waiting: "bg-waiting-soft text-waiting border-waiting",
  good: "bg-good-soft text-good border-good",
} as const;

/**
 * Always first on a profile, and in the same place on every screen:
 * allergies and conditions, in words as well as colour.
 */
export function HealthAlerts({ allergyStatus, allergies, conditions }: HealthAlertsProps) {
  const allergy = allergySummary(allergyStatus, allergies);
  const AllergyIcon = allergy.tone === "alert" ? CircleAlert : allergy.tone === "good" ? CircleCheck : CircleHelp;
  const conditionText = conditions?.trim() || NOT_RECORDED;

  return (
    <section aria-label="Allergies and conditions" className="grid gap-3 md:grid-cols-2">
      <div className={cn("flex items-start gap-3 rounded-card border-l-4 p-4", TONES[allergy.tone])}>
        <AllergyIcon aria-hidden className="mt-0.5 size-6 shrink-0" />
        <div>
          <p className="text-label font-semibold uppercase tracking-wide">Allergies</p>
          <p className="text-card-title font-semibold">{allergy.text}</p>
        </div>
      </div>
      <div
        className={cn(
          "flex items-start gap-3 rounded-card border-l-4 p-4",
          conditions?.trim() ? "border-navy bg-card text-ink shadow-card" : TONES.waiting,
        )}
      >
        <HeartPulse aria-hidden className="mt-0.5 size-6 shrink-0" />
        <div>
          <p className="text-label font-semibold uppercase tracking-wide">Conditions</p>
          <p className="text-body font-semibold whitespace-pre-line">{conditionText}</p>
        </div>
      </div>
    </section>
  );
}
