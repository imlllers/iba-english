import { Button, Group, Modal, Stack, Text } from "@mantine/core";
import { DateTimePicker } from "@mantine/dates";
import { useEffect, useMemo, useState } from "react";
import { Select } from "@/shared/ui/Select";
import { SettingsHint } from "@/shared/ui/SettingsHint";
import type { CalendarEvent, CalendarTestCandidate } from "./calendarApi";
import { localDateToOffsetIso, parseOffsetIso, startOfDay, validateWindow, windowState } from "./calendarModel";

type CreateDraft = {
  mode: "create";
  testId: string;
  from: Date | null;
  until: Date | null;
};

type EditDraft = {
  mode: "edit";
  event: CalendarEvent;
  from: Date | null;
  until: Date | null;
};

export type CalendarModalDraft = CreateDraft | EditDraft;

export type CalendarSaveInput = {
  mode: "create" | "edit";
  testId: string;
  accessId?: string;
  from: string;
  until: string;
};

export function CalendarEventModal({
  draft,
  candidates,
  pending,
  onClose,
  onSave,
}: {
  draft: CalendarModalDraft | null;
  candidates: CalendarTestCandidate[];
  pending: boolean;
  onClose: () => void;
  onSave: (input: CalendarSaveInput) => void;
}) {
  const [testId, setTestId] = useState("");
  const [from, setFrom] = useState<Date | null>(null);
  const [until, setUntil] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!draft) {
      return;
    }
    if (draft.mode === "create") {
      setTestId(draft.testId);
      setFrom(draft.from);
      setUntil(draft.until);
    } else {
      setTestId(draft.event.testId);
      setFrom(parseOffsetIso(draft.event.start));
      setUntil(parseOffsetIso(draft.event.end));
    }
    setError(null);
  }, [draft]);

  const testOptions = useMemo(() => {
    const sorted = [...candidates].sort((a, b) => a.title.localeCompare(b.title, "ru"));
    return [
      { value: "", label: candidates.length ? "Выберите тест" : "Нет сохранённых тестов" },
      ...sorted.map((item) => ({ value: item.id, label: item.title })),
    ];
  }, [candidates]);

  if (!draft) {
    return null;
  }

  const edit = draft.mode === "edit";
  const closed = edit && windowState(draft.event.start, draft.event.end, Date.now()) === "closed";
  const firstSchedule = !edit;
  const todayStart = startOfDay(new Date());
  const openMinDate = firstSchedule ? todayStart : undefined;
  const closeMinDate = from ?? (firstSchedule ? todayStart : undefined);

  const pickTest = (value: string) => {
    if (edit) {
      return;
    }
    setTestId(value);
  };

  const submit = () => {
    if (closed) {
      return;
    }
    const message = validateWindow(from, until, firstSchedule ? { blockPastDays: true } : undefined);
    if (message) {
      setError(message);
      return;
    }
    if (!testId) {
      setError("Выберите тест");
      return;
    }
    onSave({
      mode: edit ? "edit" : "create",
      testId,
      accessId: edit ? draft.event.id : undefined,
      from: localDateToOffsetIso(from!),
      until: localDateToOffsetIso(until!),
    });
  };

  return (
    <Modal opened onClose={onClose} title="Даты проведения" centered>
      <Stack gap="md">
        <Select
          label="Тест"
          withAsterisk
          value={testId}
          onChange={(value) => pickTest(value)}
          options={testOptions}
          disabled={edit || !candidates.length}
        />
        <Group gap="md" grow align="flex-start" wrap="nowrap">
          <DateTimePicker
            size="md"
            label="Начало"
            value={from}
            valueFormat="DD.MM.YYYY HH:mm"
            minDate={openMinDate}
            disabled={closed}
            onChange={(value) => {
              const next = value ? new Date(value) : null;
              setFrom(next);
              if (next && until && until.getTime() <= next.getTime()) {
                const bumped = new Date(next.getTime() + 2 * 60 * 60 * 1000);
                setUntil(bumped);
              }
            }}
            withAsterisk
          />
          <DateTimePicker
            size="md"
            label="Окончание"
            value={until}
            valueFormat="DD.MM.YYYY HH:mm"
            minDate={closeMinDate}
            disabled={closed}
            onChange={(value) => setUntil(value ? new Date(value) : null)}
            withAsterisk
          />
        </Group>
        {closed ? <SettingsHint>Тест уже завершён, даты изменить нельзя</SettingsHint> : null}
        {error && (
          <Text size="sm" c="red">{error}</Text>
        )}
        {closed ? null : (
          <Group gap="md" justify="flex-end" wrap="nowrap">
            <Button variant="default" onClick={onClose} disabled={pending}>Отмена</Button>
            <Button onClick={submit} loading={pending}>Сохранить</Button>
          </Group>
        )}
      </Stack>
    </Modal>
  );
}