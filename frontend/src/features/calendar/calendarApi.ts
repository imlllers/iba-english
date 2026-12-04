import { api, json, queryString } from "@/shared/api/client";

export type CalendarEvent = {
  id: string;
  testId: string;
  title: string;
  start: string;
  end: string;
  publicToken: string | null;
};

export type CalendarTestCandidate = {
  id: string;
  title: string;
  scheduled: boolean;
};

export const calendarApi = {
  list: (from: string, to: string) =>
    api<{ events: CalendarEvent[] }>(`/api/teacher/calendar${queryString({ from, to })}`),
  tests: () => api<CalendarTestCandidate[]>("/api/teacher/calendar/tests"),
  create: (input: { testId: string; availableFrom: string; availableUntil: string }) =>
    api<CalendarEvent>("/api/teacher/calendar", json("POST", input)),
  put: (accessId: string, input: { availableFrom: string; availableUntil: string }) =>
    api<CalendarEvent>(`/api/teacher/calendar/${accessId}`, json("PUT", input)),
  remove: (accessId: string) => api<void>(`/api/teacher/calendar/${accessId}`, json("DELETE")),
};