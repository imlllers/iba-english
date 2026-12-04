import { Button, Group, Stack, Text } from "@mantine/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { TestAccessSummary, TestStatus } from "@/entities/test/types";
import { calendarApi } from "@/features/calendar/calendarApi";
import { CalendarEventModal, type CalendarModalDraft, type CalendarSaveInput } from "@/features/calendar/CalendarEventModal";
import { dayDraft, isPastCalendarDay } from "@/features/calendar/calendarModel";
import { errorMessage } from "@/shared/api/client";
import { formatDateTime } from "@/shared/lib/format";
import { SettingsCard } from "@/shared/ui/SettingsCard";
import { SettingsHint } from "@/shared/ui/SettingsHint";
import { SettingsSectionTitle } from "@/shared/ui/SettingsSectionTitle";
import { notify } from "@/shared/ui/notify";

export function TestAccessSettingsCard({
  testId,
  status,
  accesses,
}: {
  testId: string;
  status: TestStatus;
  accesses: TestAccessSummary[];
}) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<CalendarModalDraft | null>(null);
  const candidatesQuery = useQuery({
    queryKey: ["calendar", "tests"],
    queryFn: calendarApi.tests,
    enabled: draft !== null,
  });

  const scheduleSave = useMutation({
    mutationFn: (input: CalendarSaveInput) =>
      calendarApi.create({ testId: input.testId, availableFrom: input.from, availableUntil: input.until }),
    onSuccess: () => {
      setDraft(null);
      void queryClient.invalidateQueries({ queryKey: ["tests", testId] });
      void queryClient.invalidateQueries({ queryKey: ["calendar"] });
      notify.success("Тест запланирован");
    },
    onError: (error) => notify.error(errorMessage(error, "Не удалось сохранить")),
  });

  if (status !== "PUBLISHED") {
    return null;
  }

  const openSchedule = () => {
    const next = dayDraft(new Date());
    if (isPastCalendarDay(next.from)) {
      notify.warning("Нельзя планировать на прошедшие даты");
      return;
    }
    setDraft({ mode: "create", testId, from: next.from, until: next.until });
  };

  return (
    <>
      <SettingsCard>
        <Stack gap="md">
          <Group justify="space-between" wrap="nowrap" align="center">
            <SettingsSectionTitle>Календарь</SettingsSectionTitle>
            <Button variant="light" size="compact-sm" onClick={openSchedule}>
              Запланировать
            </Button>
          </Group>
          {accesses.length === 0 ? (
            <SettingsHint>Ссылку на тест можно скопировать в календаре – нажмите «Копировать ссылку на тест»</SettingsHint>
          ) : (
            <Stack gap="sm">
              {accesses.map((access) => (
                <Stack key={access.id} gap={0}>
                  <Text size="sm" fw={600}>
                    {formatDateTime(access.availableFrom)} – {formatDateTime(access.availableUntil)}
                  </Text>
                  {!access.publicToken && (
                    <Text size="sm" c="dimmed">Ссылка отозвана</Text>
                  )}
                </Stack>
              ))}
            </Stack>
          )}
        </Stack>
      </SettingsCard>
      <CalendarEventModal
        draft={draft}
        candidates={candidatesQuery.data ?? []}
        pending={scheduleSave.isPending}
        onClose={() => setDraft(null)}
        onSave={(input) => scheduleSave.mutate(input)}
      />
    </>
  );
}