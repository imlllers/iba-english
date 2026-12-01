import type { ExamDisplayType } from "@/entities/test/types";
import { runnerLayoutOf } from "@/features/test-taking/layouts/runnerLayout";
import type { EquipmentCheckKind, EquipmentCheckLayout } from "./EquipmentCheck";

export function equipmentCheckSteps(checkPlayback: boolean, checkMicrophone: boolean): EquipmentCheckKind[] {
  const steps: EquipmentCheckKind[] = [];
  if (checkPlayback) {
    steps.push("playback");
  }
  if (checkMicrophone) {
    steps.push("microphone");
  }
  return steps;
}

export function equipmentCheckLayout(examType: ExamDisplayType | null | undefined): EquipmentCheckLayout {
  return runnerLayoutOf(examType);
}

export function equipmentCheckContinueLabel(stepIndex: number, steps: EquipmentCheckKind[]): string {
  const last = stepIndex >= steps.length - 1;
  return last ? "Start test" : "Continue";
}