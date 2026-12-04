import { Alert, Box, Button, Group, Menu, SimpleGrid, Stack, Text, TextInput } from "@mantine/core";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import ruLocale from "@fullcalendar/core/locales/ru";
import type {
  DateSelectArg,
  DatesSetArg,
  EventContentArg,
} from "@fullcalendar/core";
import type { DateClickArg } from "@fullcalendar/interaction";
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HeaderSlotContext } from "@/app/layout/headerSlot";
import { CalendarAgenda } from "@/features/calendar/CalendarAgenda";
import { CalendarEventModal, type CalendarModalDraft, type CalendarSaveInput } from "@/features/calendar/CalendarEventModal";
import { calendarApi, type CalendarEvent } from "@/features/calendar/calendarApi";
import {
  addDays,
  isPastCalendarDay,
  localDateToOffsetIso,
  dayDraft,
  maxVisibleEventsForWeekRows,
  sameDay,
  startOfDay,
  toFullCalendarEvents,
  weekRowsBetween,
} from "@/features/calendar/calendarModel";
import { errorMessage } from "@/shared/api/client";
import { useMinuteTick } from "@/shared/lib/useMinuteTick";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { Icon } from "@/shared/ui/Icon";
import { IconButton } from "@/shared/ui/IconButton";
import { Loading } from "@/shared/ui/Loading";
import { PageHeader } from "@/shared/ui/PageHeader";
import { TablePanel } from "@/shared/ui/TablePanel";
import { notify } from "@/shared/ui/notify";

const WEEKDAY_LABELS = Array.from({ length: 7 }, (_, index) => {
  const date = new Date(2026, 0, 5 + index);
  return new Intl.DateTimeFormat("ru-RU", { weekday: "long" }).format(date);
});

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, month) => {
  const label = new Intl.DateTimeFormat("ru-RU", { month: "long" }).format(new Date(2026, month, 1));
  return { value: String(month), label: label.charAt(0).toUpperCase() + label.slice(1) };
});

function yearOptions(center: number) {
  const start = center - 6;
  return Array.from({ length: 13 }, (_, index) => start + index);
}

function PeriodMenu({
  label,
  ariaLabel,
  items,
  value,
  onChange,
}: {
  label: string;
  ariaLabel: string;
  items: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Group gap={4} wrap="nowrap">
      <Text component="span" size="lg" fw={700}>
        {label}
      </Text>
      <Menu position="bottom-start" shadow="md" withinPortal>
        <Menu.Target>
          <Box component="span" style={{ display: "inline-flex" }}>
            <IconButton size="md" label={ariaLabel}>
              <Icon name="down" size={18} />
            </IconButton>
          </Box>
        </Menu.Target>
        <Menu.Dropdown mah={320} style={{ overflowY: "auto" }}>
          {items.map((item) => (
            <Menu.Item
              key={item.value}
              fw={item.value === value ? 600 : 500}
              onClick={() => onChange(item.value)}
            >
              {item.label}
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>
    </Group>
  );
}

function renderEvent(arg: EventContentArg) {
  return (
    <span className="iba-cal-event">
      <span className="iba-cal-event-title" title={arg.event.title}>{arg.event.title}</span>
    </span>
  );
}

export function CalendarPage() {
  const queryClient = useQueryClient();
  const calendarRef = useRef<InstanceType<typeof FullCalendar>>(null);
  const headerSlot = useContext(HeaderSlotContext);
  const [viewDate, setViewDate] = useState(() => startOfDay(new Date()));
  const [q, setQ] = useState("");
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [draft, setDraft] = useState<CalendarModalDraft | null>(null);
  const [removing, setRemoving] = useState<CalendarEvent | null>(null);
  const [selectedDay, setSelectedDay] = useState(() => startOfDay(new Date()));
  const hasLoadedEvents = useRef(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const [dayMaxEvents, setDayMaxEvents] = useState(2);

  const dayFrom = localDateToOffsetIso(selectedDay);
  const dayTo = localDateToOffsetIso(addDays(selectedDay, 1));
  const dayQuery = useQuery({
    queryKey: ["calendar", "day", dayFrom],
    queryFn: () => calendarApi.list(dayFrom, dayTo),
    placeholderData: keepPreviousData,
  });

  const eventsQuery = useQuery({
    queryKey: ["calendar", range?.from, range?.to],
    queryFn: () => calendarApi.list(range!.from, range!.to),
    enabled: Boolean(range),
  });

  useEffect(() => {
    if (eventsQuery.data) {
      hasLoadedEvents.current = true;
    }
  }, [eventsQuery.data]);

  const candidatesQuery = useQuery({
    queryKey: ["calendar", "tests"],
    queryFn: calendarApi.tests,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["calendar"] });
    void queryClient.invalidateQueries({ queryKey: ["tests"] });
  };

  const save = useMutation({
    mutationFn: (input: CalendarSaveInput) =>
      input.mode === "create"
        ? calendarApi.create({ testId: input.testId, availableFrom: input.from, availableUntil: input.until })
        : calendarApi.put(input.accessId!, { availableFrom: input.from, availableUntil: input.until }),
    onSuccess: (_data, variables) => {
      setDraft(null);
      refresh();
      if (variables.mode === "create") {
        notify.success("Тест запланирован");
      } else {
        notify.success("Даты изменены");
      }
    },
    onError: (error) => notify.error(errorMessage(error, "Не удалось сохранить")),
  });

  const remove = useMutation({
    mutationFn: (accessId: string) => calendarApi.remove(accessId),
    onSuccess: () => {
      setRemoving(null);
      setDraft(null);
      refresh();
      notify.success("Тест удалён из календаря");
    },
    onError: (error) => notify.error(errorMessage(error, "Не удалось удалить")),
  });

  const onDatesSet = useCallback((info: DatesSetArg) => {
    setRange({
      from: localDateToOffsetIso(info.start),
      to: localDateToOffsetIso(info.end),
    });
    setViewDate(startOfDay(info.view.currentStart));
    setDayMaxEvents(maxVisibleEventsForWeekRows(weekRowsBetween(info.start, info.end)));
  }, []);

  const nowMs = useMinuteTick();
  const search = q.trim().toLowerCase();
  const fcEvents = useMemo(() => {
    const events = eventsQuery.data?.events ?? [];
    const visible = search ? events.filter((event) => event.title.toLowerCase().includes(search)) : events;
    return toFullCalendarEvents(visible, nowMs);
  }, [eventsQuery.data?.events, search, nowMs]);

  const searchField = (
    <TextInput
      aria-label="Поиск по названию"
      placeholder="Поиск по названию"
      value={q}
      w="var(--grid-col-span-3-width)"
      leftSection={<Icon name="search" />}
      leftSectionPointerEvents="none"
      onChange={(event) => setQ(event.currentTarget.value)}
    />
  );

  const openCreate = (from: Date, until: Date, testId = "") => {
    if (isPastCalendarDay(from)) {
      notify.warning("Нельзя планировать на прошедшие даты");
      return;
    }
    setDraft({ mode: "create", testId, from, until });
  };

  const selectAllow = useCallback((info: { start: Date }) => !isPastCalendarDay(info.start), []);

  const onSelect = (info: DateSelectArg) => {
    const start = new Date(info.start);
    const end = info.end;
    const until = new Date(end.getTime() - 24 * 60 * 60 * 1000);
    start.setHours(9, 0, 0, 0);
    until.setHours(11, 0, 0, 0);
    openCreate(start, until);
    info.view.calendar.unselect();
  };

  const dayEvents = useMemo(() => {
    if (dayQuery.isPlaceholderData) {
      return [];
    }
    const events = dayQuery.data?.events ?? [];
    return search ? events.filter((event) => event.title.toLowerCase().includes(search)) : events;
  }, [dayQuery.data?.events, dayQuery.isPlaceholderData, search]);

  const onDateClick = (info: DateClickArg) => {
    setSelectedDay(startOfDay(info.date));
    info.view.calendar.unselect();
  };

  const shiftDay = (days: number) => {
    const next = addDays(selectedDay, days);
    setSelectedDay(next);
    calendarRef.current?.getApi().gotoDate(next);
  };

  const dayCellClassNames = useCallback(
    (arg: { date: Date }) => (sameDay(arg.date, selectedDay) ? ["is-selected"] : []),
    [selectedDay],
  );

  const move = (direction: "prev" | "next" | "today") => {
    const api = calendarRef.current?.getApi();
    if (!api) {
      return;
    }
    if (direction === "today") {
      api.today();
      return;
    }
    if (direction === "prev") {
      api.prev();
      return;
    }
    api.next();
  };

  const jumpTo = (year: number, month: number) => {
    const next = new Date(year, month, 1);
    calendarRef.current?.getApi().gotoDate(next);
    setSelectedDay(startOfDay(next));
  };

  const viewMonth = viewDate.getMonth();
  const viewYear = viewDate.getFullYear();

  useEffect(() => {
    const resize = () => {
      requestAnimationFrame(() => calendarRef.current?.getApi().updateSize());
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [viewDate]);

  return (
    <Stack gap="sm" className="iba-calendar-page">
      {headerSlot ? createPortal(searchField, headerSlot) : null}
      <PageHeader
        title="Календарь"
        actions={(
          <Button
            leftSection={<Icon name="plus" />}
            onClick={() => {
              const next = dayDraft(selectedDay);
              openCreate(next.from, next.until);
            }}
          >
            Запланировать тест
          </Button>
        )}
      />

      {eventsQuery.isError && (
        <Alert color="red" variant="light" role="alert">{errorMessage(eventsQuery.error, "Не удалось загрузить календарь")}</Alert>
      )}

      <div className="iba-calendar-layout iba-calendar-layout--fill">
        <TablePanel>
          <Group
            px="md"
            py="sm"
            mih={42}
            gap="md"
            wrap="nowrap"
            justify="space-between"
            align="center"
            className="iba-calendar-chrome iba-calendar-toolbar"
          >
            <Group gap="md" wrap="nowrap" style={{ minWidth: 0 }}>
              <PeriodMenu
                label={MONTH_OPTIONS[viewMonth].label}
                ariaLabel="Выбрать месяц"
                items={MONTH_OPTIONS}
                value={String(viewMonth)}
                onChange={(value) => jumpTo(viewYear, Number(value))}
              />
              <PeriodMenu
                label={String(viewYear)}
                ariaLabel="Выбрать год"
                items={yearOptions(viewYear).map((year) => ({ value: String(year), label: String(year) }))}
                value={String(viewYear)}
                onChange={(value) => jumpTo(Number(value), viewMonth)}
              />
            </Group>
            <Group gap="md" wrap="nowrap">
              <IconButton size="md" label="Назад" onClick={() => move("prev")}>
                <Icon name="back" size={18} />
              </IconButton>
              <IconButton size="md" label="Вперёд" onClick={() => move("next")}>
                <Icon name="chevron" size={18} />
              </IconButton>
            </Group>
          </Group>
          <Box ref={gridRef} className="iba-calendar iba-calendar--month" pos="relative">
            <SimpleGrid cols={7} spacing="xs" className="iba-calendar-weekdays">
              {WEEKDAY_LABELS.map((label) => (
                <Text key={label} size="sm" fw={600} c="dimmed" tt="capitalize" truncate>
                  {label}
                </Text>
              ))}
            </SimpleGrid>
            {eventsQuery.isLoading && !hasLoadedEvents.current && (
              <Box pos="absolute" inset={0} style={{ zIndex: 2, background: "color-mix(in srgb, var(--color-white) 70%, transparent)" }}>
                <Loading />
              </Box>
            )}
            <FullCalendar
              ref={calendarRef}
              plugins={[dayGridPlugin, interactionPlugin]}
              locale={ruLocale}
              initialView="dayGridMonth"
              headerToolbar={false}
              height="100%"
              selectable
              selectMirror
              editable={false}
              dayMaxEvents={dayMaxEvents}
              eventDisplay="block"
              moreLinkText={(count) => `и ещё ${count}`}
              moreLinkClick="popover"
              selectMinDistance={5}
              fixedWeekCount={false}
              dayHeaders={false}
              dayCellClassNames={dayCellClassNames}
              eventContent={renderEvent}
              events={fcEvents}
              datesSet={onDatesSet}
              dateClick={onDateClick}
              select={onSelect}
              selectAllow={selectAllow}
            />
          </Box>
        </TablePanel>

        <CalendarAgenda
          day={selectedDay}
          events={dayEvents}
          loading={dayQuery.isLoading || (dayQuery.isFetching && dayQuery.isPlaceholderData)}
          onShift={shiftDay}
          onOpen={(event) => setDraft({ mode: "edit", event, from: null, until: null })}
          onDelete={(event) => setRemoving(event)}
        />
      </div>

      <CalendarEventModal
        draft={draft}
        candidates={candidatesQuery.data ?? []}
        pending={save.isPending}
        onClose={() => setDraft(null)}
        onSave={(input) => save.mutate(input)}
      />

      <ConfirmDialog
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        title="Удалить тест из календаря?"
        confirmLabel="Удалить"
        danger
        busy={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
      >
        Ссылка перестанет работать. Тест останется в списке – его можно снова запланировать
      </ConfirmDialog>
    </Stack>
  );
}