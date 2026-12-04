import { Group, Paper, Stack, Text, UnstyledButton } from "@mantine/core";
import { useEffect, useState } from "react";
import { publicLink } from "@/features/tests/publicLink";
import { Icon } from "@/shared/ui/Icon";
import { IconButton } from "@/shared/ui/IconButton";
import { Loading } from "@/shared/ui/Loading";
import { notify } from "@/shared/ui/notify";
import type { CalendarEvent } from "./calendarApi";
import {
  formatDateTimeShort,
  formatDuration,
  formatWindowRange,
  sameDay,
  windowState,
  type WindowState,
} from "./calendarModel";

const STATE_LABELS: Record<WindowState, string> = {
  upcoming: "Запланирован",
  open: "Открыт",
  closed: "Завершён",
};

const weekdayFormat = new Intl.DateTimeFormat("ru-RU", { weekday: "long" });
const dateFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" });

function capitalize(value: string) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

type AgendaGroup = { label: string; items: CalendarEvent[] };

function groupByStart(day: Date, events: CalendarEvent[]): AgendaGroup[] {
  const sorted = [...events].sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
  const groups: AgendaGroup[] = [];
  for (const event of sorted) {
    const start = new Date(event.start);
    const label = sameDay(start, day) ? `${String(start.getHours()).padStart(2, "0")}:00` : "Продолжается";
    const last = groups[groups.length - 1];
    if (last && last.label === label) {
      last.items.push(event);
    } else {
      groups.push({ label, items: [event] });
    }
  }
  return groups;
}

function AgendaCard({
  event,
  now,
  onOpen,
  onDelete,
}: {
  event: CalendarEvent;
  now: number;
  onOpen: (event: CalendarEvent) => void;
  onDelete: (event: CalendarEvent) => void;
}) {
  const start = new Date(event.start);
  const end = new Date(event.end);
  const state = windowState(event.start, event.end, now);
  const spansDays = !sameDay(start, end);
  const [copied, setCopied] = useState(false);

  const copyLink = async () => {
    if (!event.publicToken) {
      return;
    }
    try {
      await navigator.clipboard.writeText(publicLink(event.publicToken));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify.error("Не удалось скопировать ссылку");
    }
  };

  return (
    <div className={`iba-agenda-card is-${state}`}>
      <UnstyledButton className="iba-agenda-card-main" onClick={() => onOpen(event)}>
        <Text className="iba-agenda-card-title" fw={600} size="md" lineClamp={2}>{event.title}</Text>
        <Text size="sm" c="dimmed">{STATE_LABELS[state]}</Text>
        <Group
          gap="md"
          align={spansDays ? "flex-start" : "center"}
          justify="space-between"
          wrap="nowrap"
          mt="xs"
          className="iba-agenda-card-meta"
        >
          <Group
            gap={6}
            wrap="nowrap"
            align={spansDays ? "flex-start" : "center"}
            className={`iba-agenda-card-time${spansDays ? " iba-agenda-card-time--range" : ""}`}
            style={{ flex: 1, minWidth: 0 }}
          >
            <Icon name="clock" size={16} />
            {spansDays ? (
              <Stack gap={0} style={{ minWidth: 0, flex: 1 }}>
                <Text size="sm" fw={500} truncate>
                  с {formatDateTimeShort(start)}
                </Text>
                <Text size="sm" fw={500} truncate>
                  до {formatDateTimeShort(end)}
                </Text>
                <Text size="sm" c="dimmed" className="iba-agenda-card-duration">
                  {formatDuration(end.getTime() - start.getTime())}
                </Text>
              </Stack>
            ) : (
              <Text size="sm" fw={500} truncate>
                {formatWindowRange(start, end)}
              </Text>
            )}
          </Group>
          {spansDays ? null : (
            <Text size="sm" c="dimmed" className="iba-agenda-card-duration">
              {formatDuration(end.getTime() - start.getTime())}
            </Text>
          )}
        </Group>
      </UnstyledButton>
      <div className="iba-agenda-card-actions">
        <Group gap="md" wrap="nowrap">
          {event.publicToken ? (
            <IconButton
              size="lg"
              label={copied ? "Скопировано" : "Копировать ссылку на тест"}
              onClick={(clickEvent) => {
                clickEvent.stopPropagation();
                void copyLink();
              }}
            >
              <Icon name={copied ? "check" : "copy"} size={20} />
            </IconButton>
          ) : null}
          <IconButton
            size="lg"
            color="red"
            label="Удалить из календаря"
            onClick={(clickEvent) => {
              clickEvent.stopPropagation();
              onDelete(event);
            }}
          >
            <Icon name="trash" size={20} />
          </IconButton>
        </Group>
      </div>
    </div>
  );
}

export function CalendarAgenda({
  day,
  events,
  loading,
  onShift,
  onOpen,
  onDelete,
}: {
  day: Date;
  events: CalendarEvent[];
  loading: boolean;
  onShift: (days: number) => void;
  onOpen: (event: CalendarEvent) => void;
  onDelete: (event: CalendarEvent) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!events.length) {
      return;
    }
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [events]);
  const groups = groupByStart(day, events);

  return (
    <Paper radius="md" shadow="sm" p={0} className="iba-agenda">
      <Group
        px="md"
        py="sm"
        mih={42}
        gap="md"
        justify="space-between"
        wrap="nowrap"
        align="center"
        className="iba-agenda-head"
      >
        <Stack gap={0} className="iba-agenda-head__titles" style={{ minWidth: 0, flex: 1 }}>
          <Text component="h3" m={0} size="lg" fw={700} lineClamp={1}>
            {capitalize(weekdayFormat.format(day))}
          </Text>
          <Text size="sm" fw={600} c="dimmed" lineClamp={1}>
            {dateFormat.format(day).replace(/\sг\.$/, "")}
          </Text>
        </Stack>
        <Group gap="md" wrap="nowrap">
          <IconButton size="md" label="Предыдущий день" onClick={() => onShift(-1)}>
            <Icon name="back" size={18} />
          </IconButton>
          <IconButton size="md" label="Следующий день" onClick={() => onShift(1)}>
            <Icon name="chevron" size={18} />
          </IconButton>
        </Group>
      </Group>

      <Stack gap="sm" px="md" pt={0} pb="sm" className="iba-agenda-body">
        {loading && !events.length ? <Loading /> : null}
        {!loading && !events.length ? (
          <Text size="sm" c="dimmed">На этот день запланированных тестов нет</Text>
        ) : null}
        {groups.map((group) => (
          <Stack key={group.label} gap="xs">
            <div className="iba-agenda-time">{group.label}</div>
            {group.items.map((event) => (
              <AgendaCard key={event.id} event={event} now={now} onOpen={onOpen} onDelete={onDelete} />
            ))}
          </Stack>
        ))}
      </Stack>
    </Paper>
  );
}
