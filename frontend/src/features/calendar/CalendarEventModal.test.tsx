import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MantineProvider } from "@mantine/core";
import { DatesProvider } from "@mantine/dates";
import "dayjs/locale/ru";
import { cleanup, render, screen } from "@testing-library/react";
import type { CalendarEvent, CalendarTestCandidate } from "./calendarApi";
import { CalendarEventModal, type CalendarModalDraft } from "./CalendarEventModal";
import { parseOffsetIso } from "./calendarModel";

beforeAll(() => {
  class ResizeObserverStub {
    observe() {
      return undefined;
    }
    unobserve() {
      return undefined;
    }
    disconnect() {
      return undefined;
    }
  }
  Object.defineProperty(window, "ResizeObserver", { writable: true, value: ResizeObserverStub });
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
});

afterEach(() => {
  cleanup();
});

const event: CalendarEvent = {
  id: "a1",
  testId: "t1",
  title: "IELTS mock",
  start: "2026-12-10T09:00:00+03:00",
  end: "2026-12-10T11:30:00+03:00",
  publicToken: "tok",
};

const closedEvent: CalendarEvent = {
  ...event,
  id: "a2",
  start: "2026-03-10T09:00:00+03:00",
  end: "2026-03-10T11:30:00+03:00",
};

const candidates: CalendarTestCandidate[] = [
  {
    id: "t1",
    title: "IELTS mock",
    scheduled: true,
  },
];

function renderModal(draft: CalendarModalDraft) {
  return render(
    <MantineProvider>
      <DatesProvider settings={{ locale: "ru" }}>
        <CalendarEventModal
          draft={draft}
          candidates={candidates}
          pending={false}
          onClose={() => undefined}
          onSave={vi.fn()}
        />
      </DatesProvider>
    </MantineProvider>,
  );
}

describe("CalendarEventModal", () => {
  it("disables test select in edit mode and shows scheduled dates", () => {
    renderModal({ mode: "edit", event, from: null, until: null });
    expect(screen.getByText("Даты проведения")).not.toBeNull();
    const testField = screen.getByDisplayValue("IELTS mock") as HTMLInputElement;
    expect(testField.disabled).toBe(true);
    const from = parseOffsetIso(event.start);
    const until = parseOffsetIso(event.end);
    expect(from?.getHours()).toBe(9);
    expect(until?.getHours()).toBe(11);
    expect(until?.getMinutes()).toBe(30);
    expect(screen.queryByText(/\/t\/tok/)).toBeNull();
    expect(screen.getByRole("button", { name: "Сохранить" })).not.toBeNull();
  });

  it("does not allow saving a closed access", () => {
    renderModal({ mode: "edit", event: closedEvent, from: null, until: null });
    expect(screen.queryByRole("button", { name: "Сохранить" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Закрыть" })).toBeNull();
    expect(screen.getByText("Тест уже завершён, даты изменить нельзя")).not.toBeNull();
  });

  it("does not prefill dates when picking another test in create mode", () => {
    renderModal({ mode: "create", testId: "", from: null, until: null });
    expect(screen.queryByDisplayValue("09:00")).toBeNull();
  });
});