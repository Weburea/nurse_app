import { describe, expect, test } from "vitest";
import { visitInput, joinChoices } from "@/lib/visits/form";
import { checkTime, formatTime, formatWhen, fromLagos, lagosParts } from "@/lib/visits/rules";

// Tuesday 22 December 2026, 10:00 AM in Lagos.
const now = new Date("2026-12-22T09:00:00Z");

describe("time checks, in Lagos time", () => {
  test("a normal school-day time needs no question", () => {
    expect(checkTime(fromLagos("2026-12-22", "09:30")!, now)).toEqual({ future: false, outsideHours: false });
  });

  test("a time in the future is questioned, but a clock a few minutes fast is not", () => {
    expect(checkTime(fromLagos("2026-12-22", "10:30")!, now).future).toBe(true);
    expect(checkTime(fromLagos("2026-12-22", "10:03")!, now).future).toBe(false);
  });

  test("before 8:00 AM, after 3:30 PM and at weekends are outside school hours", () => {
    expect(checkTime(fromLagos("2026-12-22", "07:55")!, now).outsideHours).toBe(true);
    expect(checkTime(fromLagos("2026-12-22", "08:00")!, now).outsideHours).toBe(false);
    expect(checkTime(fromLagos("2026-12-22", "15:30")!, now).outsideHours).toBe(false);
    expect(checkTime(fromLagos("2026-12-22", "15:31")!, now).outsideHours).toBe(true);
    // Saturday 19 December 2026
    expect(checkTime(fromLagos("2026-12-19", "10:00")!, now).outsideHours).toBe(true);
  });

  test("times are shown in Lagos, 12-hour", () => {
    expect(formatTime(new Date("2026-12-22T08:30:00Z"))).toBe("9:30 AM");
    expect(formatTime(new Date("2026-12-22T11:05:00Z"))).toBe("12:05 PM");
    expect(formatTime(new Date("2026-12-22T23:30:00Z"))).toBe("12:30 AM");
    expect(formatWhen(new Date("2026-12-22T08:30:00Z"))).toBe("Tuesday 22/12/2026, 9:30 AM");
    // 11:30 PM UTC is already the next day in Lagos.
    expect(lagosParts(new Date("2026-12-22T23:30:00Z")).date).toBe("2026-12-23");
  });

  test("typed Lagos times become the right moment", () => {
    expect(fromLagos("2026-12-22", "09:30")?.toISOString()).toBe("2026-12-22T08:30:00.000Z");
    expect(fromLagos("22/12/2026", "09:30")).toBeNull();
  });
});

describe("the visit form, checked on the server", () => {
  const base = {
    personId: "10000000-0000-0000-0000-000000000001",
    occurredAt: "2026-12-22T09:30:00+01:00",
    complaints: ["Headache"],
    otherComplaint: "",
    place: "Classroom",
    cause: "",
    firstAid: [],
    followUp: [],
    temperature: "",
    description: "",
    parentInformed: false,
    checkBack: "not_chosen" as const,
    timeConfirmed: false,
  };

  test("a complaint is needed, tapped or typed", () => {
    expect(visitInput.safeParse({ ...base, complaints: [] }).success).toBe(false);
    expect(visitInput.safeParse({ ...base, complaints: [], otherComplaint: "Ear ache" }).success).toBe(true);
  });

  test("temperature must be a real body temperature", () => {
    expect(visitInput.safeParse({ ...base, temperature: "37.8" }).success).toBe(true);
    expect(visitInput.safeParse({ ...base, temperature: "378" }).success).toBe(false);
    expect(visitInput.safeParse({ ...base, temperature: "50" }).success).toBe(false);
  });

  test("several taps become one line, like the paper log", () => {
    expect(joinChoices(["Headache", "Cough"], "")).toBe("Headache, Cough");
    expect(joinChoices([], "  ")).toBeNull();
  });
});
