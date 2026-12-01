import { Group, Text } from "@mantine/core";
import { type VoiceLevelBand, voiceMeterDisplay } from "./voiceLevel";

const LABELS: Record<VoiceLevelBand, string> = {
  silent: "Waiting",
  quiet: "Too quiet",
  good: "Good",
  loud: "Too loud",
};

const FILL: Record<VoiceLevelBand, string> = {
  silent: "var(--color-primary-soft)",
  quiet: "var(--color-warning)",
  good: "var(--color-success)",
  loud: "var(--color-error)",
};

type VoiceLevelMeterProps = {
  level: number;
  band?: VoiceLevelBand;
  label?: string;
};

export function VoiceLevelMeter({ level, band = "silent", label }: VoiceLevelMeterProps) {
  const raw = Number.isFinite(level) ? level : 0;
  const meter = voiceMeterDisplay(raw);
  const color = FILL[band];
  const status = label ?? LABELS[band];

  return (
    <div
      role="meter"
      aria-label="Voice level"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(meter * 100)}
      aria-valuetext={status}
      style={{ width: "100%" }}
    >
      <Group gap="sm" wrap="nowrap" align="center">
        <div
          aria-hidden
          style={{
            position: "relative",
            flex: 1,
            minWidth: 0,
            height: 10,
            overflow: "hidden",
            borderRadius: 999,
            background: "var(--color-primary-soft)",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              width: "100%",
              transform: `scaleX(${meter})`,
              transformOrigin: "left center",
              background: color,
              opacity: meter < 0.03 ? 0 : 1,
              transition: "background 160ms ease, opacity 120ms ease",
            }}
          />
        </div>
        <Text size="sm" fw={600} style={{ whiteSpace: "nowrap", color }}>
          {status}
        </Text>
      </Group>
    </div>
  );
}