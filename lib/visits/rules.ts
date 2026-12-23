import { TIME_ZONE } from "@/lib/time";

/** School hours from docs/decisions.md: 8:00 AM to 3:30 PM, extra classes included. */
export const SCHOOL_START_MINUTES = 8 * 60;
export const SCHOOL_END_MINUTES = 15 * 60 + 30;
/** A clock a few minutes fast is not "the future". */
export const FUTURE_GRACE_MS = 5 * 60 * 1000;

type LagosParts = { date: string; time: string; minutes: number; weekday: number };

/** The date, time and weekday in Lagos (Monday = 1 ... Sunday = 7). */
export function lagosParts(at: Date): LagosParts {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(at);
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? "";
  const hour = Number(get("hour"));
  const minute = Number(get("minute"));
  const weekday = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday")) + 1;
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    minutes: hour * 60 + minute,
    weekday,
  };
}

/** A date and time typed in Lagos time. Lagos has no daylight saving, so it is always UTC+1. */
export function fromLagos(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const at = new Date(`${date}T${time}:00+01:00`);
  return Number.isNaN(at.getTime()) ? null : at;
}

export type TimeCheck = { future: boolean; outsideHours: boolean };

/** Times that need a "yes, this is right" before saving. Never changed silently. */
export function checkTime(at: Date, now: Date = new Date()): TimeCheck {
  const { minutes, weekday } = lagosParts(at);
  return {
    future: at.getTime() > now.getTime() + FUTURE_GRACE_MS,
    outsideHours: weekday > 5 || minutes < SCHOOL_START_MINUTES || minutes > SCHOOL_END_MINUTES,
  };
}

/** For example "9:30 AM". */
export function formatTime(at: Date): string {
  const { minutes } = lagosParts(at);
  const h = Math.floor(minutes / 60);
  const m = String(minutes % 60).padStart(2, "0");
  return `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? "AM" : "PM"}`;
}

/** For example "Tuesday 23/12/2026, 9:30 AM". */
export function formatWhen(at: Date): string {
  const { date } = lagosParts(at);
  const [y, mo, d] = date.split("-");
  const day = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, weekday: "long" }).format(at);
  return `${day} ${d}/${mo}/${y}, ${formatTime(at)}`;
}
