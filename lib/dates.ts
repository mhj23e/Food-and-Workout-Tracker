// Calendar dates are "YYYY-MM-DD" strings in the user's own timezone. Weeks start Monday.
const pad = (n: number) => String(n).padStart(2, "0");

export const deviceTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

/** Today's date string in the given IANA timezone. */
export function todayIn(tz?: string | null): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz || deviceTimezone(),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export const parseDay = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
export const dayString = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (s: string, n: number) => {
  const d = parseDay(s);
  d.setDate(d.getDate() + n);
  return dayString(d);
};
export const mondayOf = (s: string) => {
  const d = parseDay(s);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dayString(d);
};
export const monthOf = (s: string) => s.slice(0, 7);
export const addMonths = (ym: string, n: number) => {
  const d = parseDay(ym + "-01");
  d.setMonth(d.getMonth() + n);
  return dayString(d).slice(0, 7);
};
export const longDay = (s: string) =>
  parseDay(s).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
export const shortDay = (s: string) =>
  parseDay(s).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

/** Current local time "HH:MM" in the given timezone. */
export function nowTimeIn(tz?: string | null): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz || deviceTimezone(),
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("hour")}:${get("minute")}`;
}

/** "13:05[:00]" -> "1:05 PM" */
export function fmtTime(t: string | null | undefined): string {
  if (!t || !/^\d{2}:\d{2}/.test(t)) return "";
  let [h, m] = t.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${ap}`;
}

export const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
