import { Alert, Button, Group, Popover, Stack, Table, Text, TextInput } from "@mantine/core";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconCalendar, IconSend } from "@tabler/icons-react";
import { useContext, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useSearchParams } from "react-router-dom";
import { HeaderSlotContext } from "@/app/layout/headerSlot";
import { liveAccessStatus } from "@/entities/test/liveAccessStatus";
import type { AccessStatus, TestSummary } from "@/entities/test/types";
import { calendarApi } from "@/features/calendar/calendarApi";
import { CalendarEventModal, type CalendarModalDraft, type CalendarSaveInput } from "@/features/calendar/CalendarEventModal";
import { dayDraft, isPastCalendarDay } from "@/features/calendar/calendarModel";
import { CreateTestDialog } from "@/features/tests/CreateTestDialog";
import { ShareTestDialog } from "@/features/tests/ShareTestDialog";
import { testsApi } from "@/features/tests/testsApi";
import { errorMessage } from "@/shared/api/client";
import { formatDateTime } from "@/shared/lib/format";
import { useDebounced } from "@/shared/lib/useDebounced";
import { useMinuteTick } from "@/shared/lib/useMinuteTick";
import { nextPageParam, useInfiniteScrollLoad, useTrimInfiniteOnLeave } from "@/shared/lib/useInfiniteScrollLoad";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { Icon } from "@/shared/ui/Icon";
import { IconButton } from "@/shared/ui/IconButton";
import { InfiniteScrollFooter } from "@/shared/ui/InfiniteScrollFooter";
import { Loading } from "@/shared/ui/Loading";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Select } from "@/shared/ui/Select";
import { SettingsHint } from "@/shared/ui/SettingsHint";
import { StatusBadge } from "@/shared/ui/StatusBadge";
import { TablePanel } from "@/shared/ui/TablePanel";
import { notify } from "@/shared/ui/notify";

const SIZE = 20;

export function TestsPage() {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [q, setQ] = useState(params.get("q") ?? "");
  const search = useDebounced(q.trim());
  const status = (params.get("status") ?? "") as AccessStatus | "";
  const examPreset = params.get("examPreset") ?? "";
  const [sharing, setSharing] = useState<TestSummary | null>(null);
  const [removing, setRemoving] = useState<TestSummary | null>(null);
  const [scheduleDraft, setScheduleDraft] = useState<CalendarModalDraft | null>(null);
  const presets = useQuery({ queryKey: ["presets"], queryFn: testsApi.presets, staleTime: 60_000 });
  const list = useInfiniteQuery({
    queryKey: ["tests", "list", { search, status, examPreset }],
    queryFn: ({ pageParam }) =>
      testsApi.list({ q: search, status, examPreset: examPreset || undefined, page: pageParam, size: SIZE }),
    initialPageParam: 0,
    getNextPageParam: nextPageParam,
    refetchOnWindowFocus: true,
  });
  useTrimInfiniteOnLeave(["tests", "list"]);

  const candidatesQuery = useQuery({
    queryKey: ["calendar", "tests"],
    queryFn: calendarApi.tests,
    enabled: scheduleDraft !== null,
  });

  const scheduleSave = useMutation({
    mutationFn: (input: CalendarSaveInput) =>
      calendarApi.create({ testId: input.testId, availableFrom: input.from, availableUntil: input.until }),
    onSuccess: () => {
      setScheduleDraft(null);
      void queryClient.invalidateQueries({ queryKey: ["tests"] });
      void queryClient.invalidateQueries({ queryKey: ["calendar"] });
      notify.success("Тест запланирован");
    },
    onError: (error) => notify.error(errorMessage(error, "Не удалось сохранить")),
  });

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    next.delete("page");
    setParams(next, { replace: true });
  };

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["tests"] });
  };

  const action = useMutation({
    mutationFn: async ({ kind, test }: { kind: "duplicate" | "remove"; test: TestSummary }) => {
      if (kind === "duplicate") {
        return testsApi.duplicate(test.id);
      }
      await testsApi.remove(test.id);
      return null;
    },
    onSuccess: (_result, { kind }) => {
      setRemoving(null);
      refresh();
      if (kind === "duplicate") {
        notify.success("Копия теста создана");
      } else if (kind === "remove") {
        notify.success("Тест удалён");
      }
    },
  });
  const actionNow = (kind: "duplicate", test: TestSummary) =>
    action.mutate({ kind, test }, { onError: (error) => notify.error(errorMessage(error, "Действие не выполнено")) });

  const openSchedule = (test: TestSummary) => {
    if (test.status !== "PUBLISHED") {
      return;
    }
    const draft = dayDraft(new Date());
    if (isPastCalendarDay(draft.from)) {
      notify.warning("Нельзя планировать на прошедшие даты");
      return;
    }
    setScheduleDraft({ mode: "create", testId: test.id, from: draft.from, until: draft.until });
  };

  const nowMs = useMinuteTick();
  const pages = list.data?.pages ?? [];
  const listMeta = pages[0];
  const items = useMemo(() => pages.flatMap((page) => page.items), [pages]);
  const needsAccessRefresh = useMemo(
    () => items.some((test) => liveAccessStatus(test, nowMs) === "SCHEDULED"),
    [items, nowMs],
  );
  useEffect(() => {
    if (!needsAccessRefresh) {
      return;
    }
    const id = window.setInterval(() => {
      void queryClient.invalidateQueries({ queryKey: ["tests", "list"] });
    }, 60_000);
    return () => window.clearInterval(id);
  }, [needsAccessRefresh, queryClient]);
  const filtersActive = Boolean(status || examPreset);
  const filtered = Boolean(search || filtersActive);
  const tableTitle = search ? "Результаты поиска" : "Все тесты";
  const headerSlot = useContext(HeaderSlotContext);
  const loadMoreRef = useInfiniteScrollLoad({
    enabled: Boolean(listMeta && items.length > 0),
    hasNextPage: Boolean(list.hasNextPage),
    isFetchingNextPage: list.isFetchingNextPage,
    fetchNextPage: list.fetchNextPage,
  });

  const searchField = (
    <TextInput
      aria-label="Поиск по названию"
      placeholder="Поиск по названию"
      value={q}
      w="var(--grid-col-span-3-width)"
      leftSection={<Icon name="search" />}
      leftSectionPointerEvents="none"
      onChange={(event) => {
        setQ(event.currentTarget.value);
        setParam("q", event.currentTarget.value.trim());
      }}
    />
  );

  return (
    <Stack gap="sm">
      {headerSlot ? createPortal(searchField, headerSlot) : null}
      <PageHeader
        title="Созданные тесты"
        actions={
          <>
            <Popover width={280} position="bottom-end" shadow="md">
              <Popover.Target>
                <Button
                  variant={filtersActive ? "light" : "subtle"}
                  color={filtersActive ? "iba" : "gray"}
                  leftSection={<Icon name="filter" />}
                >
                  Фильтр
                </Button>
              </Popover.Target>
              <Popover.Dropdown>
                <Stack gap="sm">
                  <Select
                    size="sm"
                    label="Статус"
                    value={status}
                    withinPortal={false}
                    onChange={(next) => setParam("status", next)}
                    options={[
                      { value: "", label: "Все" },
                      { value: "DRAFT", label: "Черновик" },
                      { value: "SCHEDULED", label: "Запланирован" },
                      { value: "OPEN", label: "Идёт" },
                      { value: "CLOSED", label: "Завершён" },
                    ]}
                  />
                  <Select
                    size="sm"
                    label="Тип"
                    value={examPreset}
                    withinPortal={false}
                    onChange={(next) => setParam("examPreset", next)}
                    options={[
                      { value: "", label: "Все типы" },
                      { value: "__none__", label: "Пустой тест" },
                      ...(presets.data?.map((item) => ({ value: item.id, label: item.title })) ?? []),
                    ]}
                  />
                  <Button
                    variant="subtle"
                    size="compact-sm"
                    disabled={!filtersActive}
                    style={{ alignSelf: "flex-end" }}
                    onClick={() => {
                      const next = new URLSearchParams(params);
                      next.delete("status");
                      next.delete("examPreset");
                      next.delete("page");
                      setParams(next, { replace: true });
                    }}
                  >
                    Сбросить фильтр
                  </Button>
                </Stack>
              </Popover.Dropdown>
            </Popover>
            <Button leftSection={<Icon name="plus" />} onClick={() => setParam("create", "1")}>
              Создать тест
            </Button>
          </>
        }
      />

      {list.isLoading && <Loading />}
      {list.isError && (
        <Alert color="red" variant="light" role="alert">{errorMessage(list.error, "Не удалось загрузить тесты")}</Alert>
      )}
      {listMeta && (
        <TablePanel>
          <Group px="md" py="sm" mih={42} className="media-files__head">
            <Text size="lg" fw={700} truncate style={{ minWidth: 0 }}>
              {tableTitle} ({listMeta.total})
            </Text>
          </Group>
          {items.length === 0 ? (
            <Stack gap={4} align="center" py={48} px="md" className="media-files__empty">
              <Text fw={600}>{filtered ? "Ничего не найдено" : "Тестов пока нет"}</Text>
              <SettingsHint>
                {filtered
                  ? "Измените запрос или фильтр статуса"
                  : "Создайте тест с нуля или по шаблону структуры"}
              </SettingsHint>
            </Stack>
          ) : (
          <Table.ScrollContainer minWidth="100%">
            <Table layout="fixed">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th w="22%">Название</Table.Th>
                  <Table.Th w="12%" ta="center">Тип</Table.Th>
                  <Table.Th w="14%" ta="center">Статус</Table.Th>
                  <Table.Th w="10%" ta="center">Вопросов</Table.Th>
                  <Table.Th w="14%" ta="center">Изменён</Table.Th>
                  <Table.Th w="28%" ta="center">Действия</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {items.map((test) => (
                  <Table.Tr key={test.id}>
                    <Table.Td>
                      <Stack gap={0}>
                        <Text component={Link} to={`/teacher/tests/${test.id}`} target="_blank" rel="noopener noreferrer" fw={600} c="iba">
                          {test.title}
                        </Text>
                      </Stack>
                    </Table.Td>
                    <Table.Td ta="center" fz="md">{test.examPreset ? test.examPreset.replaceAll("_", " ") : "–"}</Table.Td>
                    <Table.Td ta="center">
                      <Stack gap={0} align="center">
                        <StatusBadge status={liveAccessStatus(test, nowMs)} />
                        {test.hasUnpublishedChanges && (
                          <Text fz="xs" c="dimmed">Есть изменения</Text>
                        )}
                      </Stack>
                    </Table.Td>
                    <Table.Td ta="center" fz="md">{test.questionCount}</Table.Td>
                    <Table.Td ta="center" fz="md">{formatDateTime(test.updatedAt)}</Table.Td>
                    <Table.Td>
                      <Group gap="md" wrap="nowrap" justify="center">
                        {test.status === "PUBLISHED" && (
                          <IconButton
                            size="lg"
                            label="Запланировать тест"
                            aria-label={`Запланировать тест «${test.title}»`}
                            disabled={scheduleSave.isPending}
                            onClick={() => openSchedule(test)}
                          >
                            <IconCalendar size={20} stroke={2.25} aria-hidden />
                          </IconButton>
                        )}
                        <IconButton
                          size="lg"
                          label="Демо-версия"
                          aria-label={`Демо-версия теста «${test.title}»`}
                          onClick={() => window.open(`/teacher/tests/${test.id}/preview`, "_blank", "noopener")}
                        >
                          <Icon name="eye" size={20} />
                        </IconButton>
                        <IconButton
                          size="lg"
                          label="Поделиться"
                          aria-label={`Поделиться тестом «${test.title}»`}
                          onClick={() => setSharing(test)}
                        >
                          <IconSend size={20} stroke={2.25} aria-hidden />
                        </IconButton>
                        <IconButton
                          size="lg"
                          label="Копировать тест"
                          aria-label={`Копировать тест «${test.title}»`}
                          disabled={action.isPending}
                          onClick={() => actionNow("duplicate", test)}
                        >
                          <Icon name="copy" size={20} />
                        </IconButton>
                        <IconButton
                          size="lg"
                          color="red"
                          label="Удалить тест"
                          aria-label={`Удалить тест «${test.title}»`}
                          onClick={() => setRemoving(test)}
                        >
                          <Icon name="trash" size={20} />
                        </IconButton>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
          )}
        </TablePanel>
      )}
      <InfiniteScrollFooter
        sentinelRef={loadMoreRef}
        hasNextPage={Boolean(listMeta && items.length > 0 && list.hasNextPage)}
        loading={list.isFetchingNextPage}
      />
      <CalendarEventModal
        draft={scheduleDraft}
        candidates={candidatesQuery.data ?? []}
        pending={scheduleSave.isPending}
        onClose={() => setScheduleDraft(null)}
        onSave={(input) => scheduleSave.mutate(input)}
      />
      <CreateTestDialog open={params.get("create") === "1"} onClose={() => setParam("create", "")} />
      {sharing && <ShareTestDialog test={sharing} onClose={() => setSharing(null)} />}
      {removing && (
        <ConfirmDialog
          open
          title="Удалить тест?"
          confirmLabel="Удалить"
          danger
          busy={action.isPending}
          error={action.isError ? errorMessage(action.error, "Не удалось удалить") : undefined}
          onConfirm={() => action.mutate({ kind: "remove", test: removing })}
          onClose={() => {
            setRemoving(null);
            action.reset();
          }}
        >
          Тест «{removing.title}» будет удалён вместе с заданиями, ссылкой и результатами попыток. Это нельзя отменить.
        </ConfirmDialog>
      )}
    </Stack>
  );
}