import { BadRequestException } from "@nestjs/common";

/**
 * Attendance days follow the school's classroom day, not the server's UTC day.
 * The default matches the web app (`Asia/Jakarta`); deployments can override
 * it with `ATTENDANCE_TIMEZONE` when the school is in another zone.
 */
const ATTENDANCE_TIMEZONE = process.env.ATTENDANCE_TIMEZONE ?? "Asia/Jakarta";

export function dateKeyInTimeZone(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException("Invalid date");
  }
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: ATTENDANCE_TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const part = (type: string) =>
      parts.find((item) => item.type === type)?.value ?? "";
    return `${part("year")}-${part("month")}-${part("day")}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function todayKey(): string {
  return dateKeyInTimeZone(new Date());
}

/** Store every attendance row at 00:00 UTC of the school's classroom day. */
export function normalizeAttendanceDate(value: Date | string): Date {
  return new Date(`${dateKeyInTimeZone(value)}T00:00:00.000Z`);
}

export function addDaysToKey(key: string, amount: number): string {
  const date = new Date(`${key}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function keysBetween(fromKey: string, toKey: string): string[] {
  const keys: string[] = [];
  for (
    let cursor = fromKey;
    cursor <= toKey;
    cursor = addDaysToKey(cursor, 1)
  ) {
    keys.push(cursor);
  }
  return keys;
}
