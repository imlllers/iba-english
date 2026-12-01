import { Card } from "@mantine/core";
import type { ReactNode } from "react";

type ToeflPreviewShellProps = {
  ariaLabel: string;
  children: ReactNode;
};

export function ToeflPreviewShell({ ariaLabel, children }: ToeflPreviewShellProps) {
  return (
    <Card
      component="aside"
      shadow="sm"
      bg="white"
      aria-label={ariaLabel}
      data-card-action
      data-runner-layout="toefl"
      px="md"
      py="sm"
      className="runner-task-card iba-test-copy"
      style={{ fontWeight: 500, fontSize: "var(--type-body, 1rem)" }}
    >
      {children}
    </Card>
  );
}