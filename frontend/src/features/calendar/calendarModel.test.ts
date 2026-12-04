import { describe, expect, it } from "vitest";
import {
  dayDraft,
  formatDateTimeShort,
  formatDuration,
  formatWindowRange,
  nextWindowDraft,
  toFullCalendarEvents,
  isPastCalendarDay,
  maxVisibleEventsForWeekRows,
  validateWindow,
  weekRowsBetween,
  windowState,
} from "./calendarModel";

describe("calendarModel", () => {
  it("maps events for FullCalendar", () => {
    const now = new Date("2026-01-01T11:00:00+03:00").getTime();
    const rows = toFullCalendarEvents([
      { id: "access-a", testId: "a", title: "Demo", start: "2026-01-01T10:00:00+03:00", end: "2026-01-01T12:00:00+03:00", publicToken: "tok" },
    ], now);
    expect(rows[0]?.id).toBe("access-a");
    expect(rows[0]?.start).toBe("2026-01-01T10:00:00+03:00");
    expect(rows[0]?.classNames).toEqual(["is-open"]);
  });

  it("detects window state", () => {
    const start = "2026-01-01T10:00:00+03:00";
    const end = "2026-01-01T12:00:00+03:00";
    expect(windowState(start, end, new Date("2026-01-01T09:00:00+03:00").getTime())).toBe("upcoming");
    expect(windowState(start, end, new Date("2026-01-01T10:00:00+03:00").getTime())).toBe("open");
    expect(windowState(start, end, new Date("2026-01-01T12:00:00+03:00").getTime())).toBe("closed");
  });

  it("formats durations", () => {
    expect(formatDuration(45 * 60 * 1000)).toBe("45 мин");
    expect(formatDuration(2 * 60 * 60 * 1000)).toBe("2 ч");
    expect(formatDuration(150 * 60 * 1000)).toBe("2 ч 30 мин");
    expect(formatDuration(26 * 60 * 60 * 1000)).toBe("1 д 2 ч");
    expect(formatDuration((25 * 60 + 59) * 60 * 1000)).toBe("1 д 1 ч 59 мин");
  });

  it("formats window ranges", () => {
    expect(formatWindowRange(new Date(2026, 11, 1, 9, 0), new Date(2026, 11, 1, 11, 30))).toBe("09:00-11:30");
    expect(formatWindowRange(new Date(2026, 11, 1, 19, 0), new Date(2026, 11, 2, 11, 0))).toBe("1 дек, 19:00-2 дек, 11:00");
  });

  it("formats short date with time", () => {
    expect(formatDateTimeShort(new Date(2026, 11, 3, 21, 31))).toBe("3 дек, 21:31");
  });

  it("drafts a window for a chosen day", () => {
    const { from, until } = dayDraft(new Date(2026, 11, 5), new Date(2026, 11, 1, 10, 25).getTime());
    expect(from).toEqual(new Date(2026, 11, 5, 9, 0));
    expect(until).toEqual(new Date(2026, 11, 5, 11, 0));
  });

  it("drafts next window from the next full hour", () => {
    const { from, until } = nextWindowDraft(new Date(2026, 0, 1, 10, 25).getTime());
    expect(from).toEqual(new Date(2026, 0, 1, 11, 0));
    expect(until).toEqual(new Date(2026, 0, 1, 13, 0));
  });

  it("validates window order", () => {
    const from = new Date("2026-01-01T10:00:00");
    const until = new Date("2026-01-01T09:00:00");
    expect(validateWindow(from, until)).toBe("Окончание должно быть позже начала");
    expect(validateWindow(from, new Date("2026-01-01T11:00:00"))).toBeNull();
  });

  it("blocks new windows on past calendar days", () => {
    const now = new Date("2026-12-02T15:00:00").getTime();
    expect(isPastCalendarDay(new Date("2026-12-01T23:00:00"), now)).toBe(true);
    expect(isPastCalendarDay(new Date("2026-12-02T08:00:00"), now)).toBe(false);
    const past = new Date("2026-12-01T09:00:00");
    const until = new Date("2026-12-01T11:00:00");
    expect(validateWindow(past, until, { blockPastDays: true, nowMs: now })).toBe(
      "Нельзя планировать на прошедшие даты",
    );
  });

  it("counts week rows and maps visible events", () => {
    expect(weekRowsBetween(new Date(2027, 1, 1), new Date(2027, 2, 1))).toBe(4);
    expect(weekRowsBetween(new Date(2026, 10, 30), new Date(2027, 0, 4))).toBe(5);
    expect(weekRowsBetween(new Date(2026, 9, 26), new Date(2026, 11, 7))).toBe(6);
    expect(maxVisibleEventsForWeekRows(4)).toBe(4);
    expect(maxVisibleEventsForWeekRows(5)).toBe(2);
    expect(maxVisibleEventsForWeekRows(6)).toBe(1);
  });
});