/** App display timezone (India). */
export const APP_TIME_ZONE = "Asia/Kolkata";

/**
 * Parse API / DB date strings reliably (ISO UTC, MySQL datetime, etc.).
 */
export function parseApiDate(value) {
  if (value == null || value === "") return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const s = String(value).trim();
  if (!s) return null;

  // MySQL: "2026-07-12 23:19:00" — stored UTC from Sequelize, treat as UTC
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s)) {
    const d = new Date(s.replace(" ", "T") + (s.endsWith("Z") ? "" : "Z"));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // ISO without timezone — assume UTC from server
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s) && !/[zZ]|[+-]\d{2}:\d{2}$/.test(s)) {
    const d = new Date(s + "Z");
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Format for lists and detail (date + time in IST). */
export function formatAppDateTime(value, options = {}) {
  const d = parseApiDate(value);
  if (!d) return "—";
  return d.toLocaleString("en-IN", {
    timeZone: APP_TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    ...options,
  });
}

/** Shorter format for compact cards. */
export function formatAppDateTimeShort(value) {
  const d = parseApiDate(value);
  if (!d) return "—";
  return d.toLocaleString("en-IN", {
    timeZone: APP_TIME_ZONE,
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Date only in IST. */
export function formatAppDate(value) {
  const d = parseApiDate(value);
  if (!d) return "—";
  return d.toLocaleDateString("en-IN", {
    timeZone: APP_TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** Time only in IST. */
export function formatAppTime(value) {
  const d = parseApiDate(value);
  if (!d) return "—";
  return d.toLocaleTimeString("en-IN", {
    timeZone: APP_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Value for `<input type="datetime-local" />` in local browser time. */
export function toDatetimeLocalValue(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Convert datetime-local string (browser local wall time) to ISO with offset for the API.
 * Avoids shifting the user's chosen clock time when using toISOString() (UTC).
 */
export function datetimeLocalToOffsetIso(localValue) {
  if (!localValue) return null;
  const d = new Date(localValue);
  if (Number.isNaN(d.getTime())) return null;
  const pad = (n) => String(n).padStart(2, "0");
  const tz = -d.getTimezoneOffset();
  const sign = tz >= 0 ? "+" : "-";
  const abs = Math.abs(tz);
  const hh = pad(Math.floor(abs / 60));
  const mm = pad(abs % 60);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${sign}${hh}:${mm}`;
}
