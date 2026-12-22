import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

export type Choice = { value: string; label: string; disabled?: boolean };

type ChoiceChipsProps = {
  /** Shared name for the radio or checkbox inputs. */
  name: string;
  legend: string;
  choices: Choice[];
  /** "one" lets her pick a single choice. "many" lets her pick several. */
  pick?: "one" | "many";
  value?: string[];
  defaultValue?: string[];
  onChange?: (value: string[]) => void;
  hideLegend?: boolean;
};

/** Tap-first quick choices. Built on real radio or checkbox inputs, so keyboards and screen readers work. */
export function ChoiceChips({
  name,
  legend,
  choices,
  pick = "one",
  value,
  defaultValue,
  onChange,
  hideLegend = false,
}: ChoiceChipsProps) {
  const type = pick === "one" ? "radio" : "checkbox";

  function handleChange(choice: string, checked: boolean) {
    if (!onChange) return;
    if (pick === "one") return onChange([choice]);
    const current = value ?? [];
    onChange(checked ? [...current, choice] : current.filter((v) => v !== choice));
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className={cn("mb-2 text-label font-medium text-ink", hideLegend && "sr-only")}>
        {legend}
      </legend>
      <div className="flex flex-wrap gap-2">
        {choices.map((choice) => (
          <label key={choice.value} className="relative">
            <input
              type={type}
              name={name}
              value={choice.value}
              disabled={choice.disabled}
              className="peer sr-only"
              {...(value !== undefined
                ? {
                    checked: value.includes(choice.value),
                    onChange: (e) => handleChange(choice.value, e.currentTarget.checked),
                  }
                : { defaultChecked: defaultValue?.includes(choice.value) })}
            />
            <span
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-line-strong bg-card px-4 text-label font-medium text-ink transition-colors",
                "hover:bg-strip-hover",
                "peer-checked:border-navy peer-checked:bg-navy peer-checked:text-white",
                "peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-navy",
                "peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
                "[&>svg]:hidden peer-checked:[&>svg]:block",
              )}
            >
              <Check aria-hidden className="size-4" />
              {choice.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
