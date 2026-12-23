import { z } from "zod";

const choice = z.string().trim().min(1).max(80);

/** What the New visit form sends. Checked again on the server. */
export const visitInput = z
  .object({
    personId: z.guid(),
    occurredAt: z.iso.datetime({ offset: true }),
    complaints: z.array(choice).max(6),
    otherComplaint: z.string().trim().max(100),
    place: z.string().trim().max(100),
    cause: z.string().trim().max(100),
    firstAid: z.array(choice).max(10),
    followUp: z.array(choice).max(6),
    temperature: z
      .string()
      .trim()
      .refine((v) => v === "" || (/^\d{2}(\.\d)?$/.test(v) && Number(v) >= 30 && Number(v) <= 45), "Enter a temperature between 30 and 45 °C, like 37.8"),
    description: z.string().trim().max(2000, "Use 2000 characters or fewer"),
    parentInformed: z.boolean(),
    checkBack: z.enum(["not_chosen", "not_needed"]),
    /** The nurse said yes to a time in the future or outside school hours. */
    timeConfirmed: z.boolean(),
  })
  .refine((v) => v.complaints.length > 0 || v.otherComplaint !== "", {
    path: ["complaints"],
    message: "Choose or type what is wrong",
  });

export type VisitInput = z.output<typeof visitInput>;
export type VisitFormValues = z.input<typeof visitInput>;

/** Several taps become one line in the log, like the paper book: "Headache, Cough". */
export function joinChoices(items: string[], extra = ""): string | null {
  const all = [...items, extra.trim()].filter(Boolean);
  return all.length ? all.join(", ") : null;
}
