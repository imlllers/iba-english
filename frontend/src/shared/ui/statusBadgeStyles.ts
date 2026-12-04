export type StatusBadgeStyle = { backgroundColor: string; color: string };

const tone = (bg: string, fg: string): StatusBadgeStyle => ({
  backgroundColor: bg,
  color: fg,
});

export const STATUS_BADGE_STYLES: Record<string, StatusBadgeStyle> = {
  DRAFT: tone("var(--status-neutral-bg)", "var(--status-neutral-fg)"),
  PUBLISHED: tone("var(--status-success-bg)", "var(--status-success-fg)"),
  SCHEDULED: tone("var(--status-scheduled-bg)", "var(--status-scheduled-fg)"),
  OPEN: tone("var(--status-open-bg)", "var(--status-open-fg)"),
  CLOSED: tone("var(--status-closed-bg)", "var(--status-closed-fg)"),
  ACTIVE: tone("var(--status-success-bg)", "var(--status-success-fg)"),
  BLOCKED: tone("var(--status-danger-bg)", "var(--status-danger-fg)"),
  IN_PROGRESS: tone("var(--status-progress-bg)", "var(--status-progress-fg)"),
  SUBMITTED: tone("var(--status-info-bg)", "var(--status-info-fg)"),
  AUTO_GRADED: tone("var(--status-success-bg)", "var(--status-success-fg)"),
  NEEDS_REVIEW: tone("var(--status-warn-bg)", "var(--status-warn-fg)"),
  REVIEWED: tone("var(--status-success-bg)", "var(--status-success-fg)"),
};

export const STATUS_BADGE_FALLBACK: StatusBadgeStyle = tone(
  "var(--status-muted-bg)",
  "var(--status-muted-fg)",
);