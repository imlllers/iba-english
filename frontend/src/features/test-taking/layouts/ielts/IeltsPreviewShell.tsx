import { Card } from "@mantine/core";
import type { ReactNode } from "react";

type IeltsPreviewShellProps = {
  ariaLabel: string;
  children: ReactNode;
};

export function IeltsPreviewShell({ ariaLabel, children }: IeltsPreviewShellProps) {
  return (
    <Card
      component="aside"
      shadow="sm"
      bg="white"
      aria-label={ariaLabel}
      data-card-action
      data-runner-layout="ielts"
      className="runner-task-card iba-test-copy"
      style={{ fontWeight: 500, fontSize: "var(--type-body, 1rem)" }}
    >
      {children}
    </Card>
  );
}