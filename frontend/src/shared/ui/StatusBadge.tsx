import { Badge } from "@mantine/core";
import { STATUS_LABELS } from "@/shared/lib/labels";
import { STATUS_BADGE_FALLBACK, STATUS_BADGE_STYLES } from "@/shared/ui/statusBadgeStyles";

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const styles = STATUS_BADGE_STYLES[status] ?? STATUS_BADGE_FALLBACK;
  return (
    <Badge variant="light" size="md" fz={11} styles={{ root: styles }}>
      {label ?? STATUS_LABELS[status] ?? status}
    </Badge>
  );
}