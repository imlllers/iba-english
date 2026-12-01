import { describe, expect, it } from "vitest";
import {
  createVoiceGate,
  followVoiceMeter,
  rmsToDb,
  timeDomainRms,
  voiceLevelBand,
  voiceLevelBandHysteresis,
  voiceMeterDisplay,
  voiceMeterValue,
  VOICE_METER_LOUD,
  VOICE_METER_QUIET,
} from "./voiceLevel";

function run(gate: ReturnType<typeof createVoiceGate>, rms: () => number, ms: number) {
  let out = 0;
  let opened = false;
  for (let t = 0; t < ms; t += 16) {
    out = gate.update(rms(), 16);
    opened ||= gate.isOpen();
  }
  return { out, opened };
}

describe("voiceMeterValue", () => {
  it("maps silence to zero and 0 dB to the top of the bar", () => {
    expect(voiceMeterValue(0)).toBe(0);
    expect(voiceMeterValue(1)).toBe(VOICE_METER_LOUD);
  });

  it("maps -50 dB to the quiet/good boundary", () => {
    expect(voiceMeterValue(0.00316227766)).toBeCloseTo(VOICE_METER_QUIET, 2);
  });

  it("uses a decibel scale", () => {
    expect(rmsToDb(0.1)).toBeCloseTo(-20);
    expect(rmsToDb(0.01)).toBeCloseTo(-40);
  });

  it("puts conversational speech in the good zone", () => {
    expect(voiceLevelBand(voiceMeterValue(0.01))).toBe("good");
    expect(voiceLevelBand(voiceMeterValue(0.1))).toBe("good");
  });
});

describe("createVoiceGate", () => {
  it("stays closed on flickering room noise", () => {
    const gate = createVoiceGate();
    let i = 0;
    const noise = () => (i++ % 3 === 0 ? 0.003 : 0.0008);
    expect(run(gate, noise, 5000).opened).toBe(false);
  });

  it("opens for speech well above the noise floor", () => {
    const gate = createVoiceGate();
    run(gate, () => 0.001, 2000);
    const { out, opened } = run(gate, () => 0.05, 400);
    expect(opened).toBe(true);
    expect(voiceLevelBand(out)).toBe("good");
  });

  it("ignores a single click", () => {
    const gate = createVoiceGate();
    run(gate, () => 0.001, 2000);
    gate.update(0.2, 16);
    expect(run(gate, () => 0.001, 500).opened).toBe(false);
  });
});

describe("band hysteresis", () => {
  it("does not flip to good on a small blip", () => {
    expect(voiceLevelBandHysteresis("quiet", 0.51)).toBe("quiet");
    expect(voiceLevelBandHysteresis("quiet", 0.54)).toBe("good");
    expect(voiceLevelBandHysteresis("good", 0.47)).toBe("good");
    expect(voiceLevelBandHysteresis("good", 0.42)).toBe("quiet");
  });
});

describe("voiceMeterDisplay", () => {
  it("clamps the bar at 0 dB", () => {
    expect(voiceMeterDisplay(1.3)).toBe(1);
  });
});

describe("followVoiceMeter", () => {
  it("rises and falls gradually", () => {
    const risen = followVoiceMeter(0.2, 0.7, 16);
    expect(risen).toBeGreaterThan(0.2);
    expect(risen).toBeLessThan(0.7);
  });
});

describe("timeDomainRms", () => {
  it("works on float samples", () => {
    expect(timeDomainRms(new Float32Array(8))).toBe(0);
    expect(timeDomainRms(new Float32Array([0.5, -0.5]))).toBeCloseTo(0.5);
  });
});
