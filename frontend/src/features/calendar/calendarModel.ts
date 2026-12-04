import type { CalendarEvent } from "./calendarApi";

export type WindowState = "upcoming" | "open" | "closed";

export function windowState(start: string, end: string, nowMs: number): WindowState {
  if (nowMs < new Date(start).getTime()) {
    return "upcoming";
  }
  return nowMs < new Date(end).getTime() ? "open" : "closed";
}

export function toFullCalendarEvents(events: CalendarEvent[], nowMs = Date.now()) {
  return events.map((event) => {
    const state = windowState(event.start, event.end, nowMs);
    return {
      id: event.id,
      title: event.title,
      start: event.start,
      end: event.end,
      classNames: [`is-${state}`],
      backgroundColor: "transparent",
      extendedProps: { publicToken: event.publicToken, state },
    };
  });
}

export function startOfDay(value: Date) {
  const day = new Date(value);
  day.setHours(0, 0, 0, 0);
  return day;
}

export function addDays(value: Date, days: number) {
  const next = new Date(value);
  next.setDate(next.getDate() + days);
  return next;
}

export function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function isPastCalendarDay(day: Date, nowMs = Date.now()) {
  return startOfDay(day).getTime() < startOfDay(new Date(nowMs)).getTime();
}

export function formatDuration(ms: number) {
  const total = Math.max(0, Math.round(ms / 60000));
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const minutes = total % 60;
  const parts = [days ? `${days} д` : "", hours ? `${hours} ч` : "", minutes ? `${minutes} мин` : ""].filter(Boolean);
  return parts.length ? parts.join(" ") : "0 мин";
}

const timeFormat = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit", hour12: false });
const shortDateFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" });

function shortDate(value: Date) {
  return shortDateFormat.format(value).replace(".", "");
}

export function formatTime(value: Date) {
  return timeFormat.format(value);
}

export function formatWindowRange(start: Date, end: Date) {
  if (sameDay(start, end)) {
    return `${formatTime(start)}-${formatTime(end)}`;
  }
  return `${shortDate(start)}, ${formatTime(start)}-${shortDate(end)}, ${formatTime(end)}`;
}

export function formatDateTimeShort(value: Date) {
  return `${shortDate(value)}, ${formatTime(value)}`;
}

export function dayDraft(day: Date, nowMs = Date.now()) {
  if (sameDay(day, new Date(nowMs))) {
    return nextWindowDraft(nowMs);
  }
  const from = new Date(day);
  from.setHours(9, 0, 0, 0);
  const until = new Date(day);
  until.setHours(11, 0, 0, 0);
  return { from, until };
}

export function nextWindowDraft(nowMs = Date.now()) {
  const from = new Date(nowMs);
  from.setMinutes(0, 0, 0);
  from.setHours(from.getHours() + 1);
  const until = new Date(from.getTime() + 2 * 60 * 60 * 1000);
  return { from, until };
}

export function validateWindow(
  from: Date | null,
  until: Date | null,
  options?: { blockPastDays?: boolean; nowMs?: number },
): string | null {
  if (!from || !until) {
    return "Укажите начало и окончание";
  }
  if (options?.blockPastDays && isPastCalendarDay(from, options.nowMs)) {
    return "Нельзя планировать на прошедшие даты";
  }
  if (until.getTime() <= from.getTime()) {
    return "Окончание должно быть позже начала";
  }
  return null;
}

export function localDateToOffsetIso(value: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const offsetMinutes = -value.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  const hours = pad(Math.floor(abs / 60));
  const minutes = pad(abs % 60);
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}${sign}${hours}:${minutes}`;
}

export function parseOffsetIso(value: string | null | undefined) {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function weekRowsBetween(start: Date, end: Date) {
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / WEEK_MS));
}

export function maxVisibleEventsForWeekRows(weekRows: number) {
  if (weekRows <= 4) {
    return 4;
  }
  if (weekRows <= 5) {
    return 2;
  }
  return 1;
}