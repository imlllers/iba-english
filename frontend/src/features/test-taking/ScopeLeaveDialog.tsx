import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { forwardConfirmCopy } from "./runnerNavigation";
import type { RunnerPage } from "./runnerPages";

type ScopeLeaveDialogProps = {
  current: RunnerPage | null | undefined;
  next: RunnerPage | null | undefined;
  open: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function ScopeLeaveDialog({ current, next, open, onConfirm, onClose }: ScopeLeaveDialogProps) {
  const copy = current && next ? forwardConfirmCopy(current, next) : null;
  if (!copy) {
    return null;
  }
  return (
    <ConfirmDialog
      open={open}
      title={copy.title}
      confirmLabel={copy.confirmLabel}
      cancelLabel={copy.cancelLabel}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      {copy.body}
    </ConfirmDialog>
  );
}
