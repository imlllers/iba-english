export const VOICE_DB_FLOOR = -100;
export const VOICE_DB_QUIET = -50;
export const VOICE_DB_LOUD = 0;
export const VOICE_DB_GOOD_ENTER = -48;
export const VOICE_DB_GOOD_LEAVE = -56;
export const VOICE_GATE_OPEN_DB = 12;
export const VOICE_GATE_CLOSE_DB = 6;
export const VOICE_GATE_OPEN_MS = 90;
export const VOICE_GATE_CLOSE_MS = 300;
export const VOICE_GATE_CALIBRATE_MS = 1000;

function dbToMeter(db: number) {
  return (db - VOICE_DB_FLOOR) / -VOICE_DB_FLOOR;
}

export const VOICE_METER_QUIET = dbToMeter(VOICE_DB_QUIET);
export const VOICE_METER_LOUD = dbToMeter(VOICE_DB_LOUD);
export const VOICE_METER_GOOD_ENTER = dbToMeter(VOICE_DB_GOOD_ENTER);
export const VOICE_METER_GOOD_LEAVE = dbToMeter(VOICE_DB_GOOD_LEAVE);
export const VOICE_METER_ATTACK_MS = 50;
export const VOICE_METER_RELEASE_MS = 220;

export type VoiceLevelBand = "silent" | "quiet" | "good" | "loud";

export function rmsToDb(rms: number) {
  if (!Number.isFinite(rms) || rms <= 0) {
    return VOICE_DB_FLOOR;
  }
  return Math.max(VOICE_DB_FLOOR, 20 * Math.log10(rms));
}

export function voiceMeterValue(rms: number) {
  return dbToMeter(rmsToDb(rms));
}

export function voiceMeterDisplay(meter: number) {
  return Math.min(1, Math.max(0, meter));
}

export function voiceLevelBand(meter: number): VoiceLevelBand {
  if (!Number.isFinite(meter) || meter <= 0) {
    return "silent";
  }
  if (meter < VOICE_METER_QUIET) {
    return "quiet";
  }
  if (meter > VOICE_METER_LOUD) {
    return "loud";
  }
  return "good";
}

export function voiceLevelBandHysteresis(current: VoiceLevelBand, meter: number): VoiceLevelBand {
  if (!Number.isFinite(meter) || meter <= 0.02) {
    return "silent";
  }
  if (meter > VOICE_METER_LOUD) {
    return "loud";
  }
  if (current === "good" || current === "loud") {
    return meter < VOICE_METER_GOOD_LEAVE ? "quiet" : "good";
  }
  return meter >= VOICE_METER_GOOD_ENTER ? "good" : "quiet";
}

export function followVoiceMeter(current: number, next: number, dtMs: number) {
  const from = Number.isFinite(current) ? current : 0;
  const to = Number.isFinite(next) ? next : 0;
  const tau = to > from ? VOICE_METER_ATTACK_MS : VOICE_METER_RELEASE_MS;
  const dt = Math.min(80, Math.max(0, dtMs));
  const alpha = 1 - Math.exp(-dt / tau);
  return from + (to - from) * alpha;
}

function ease(from: number, to: number, dtMs: number, tauMs: number) {
  return from + (to - from) * (1 - Math.exp(-dtMs / tauMs));
}

export type VoiceGate = {
  update: (rms: number, dtMs: number) => number;
  isOpen: () => boolean;
  reset: () => void;
};

export function createVoiceGate(): VoiceGate {
  let floorDb: number | null = null;
  let levelDb = VOICE_DB_FLOOR;
  let open = false;
  let pendingMs = 0;
  let elapsedMs = 0;

  return {
    update(rms, dtMs) {
      const dt = Math.min(80, Math.max(0, dtMs));
      const db = rmsToDb(rms);
      elapsedMs += dt;

      if (floorDb === null) {
        levelDb = db;
        floorDb = db;
      } else {
        levelDb = ease(levelDb, db, dt, db > levelDb ? 40 : 120);
      }

      if (elapsedMs < VOICE_GATE_CALIBRATE_MS) {
        floorDb = Math.max(floorDb, levelDb);
        return 0;
      }
      if (levelDb < floorDb) {
        floorDb = ease(floorDb, levelDb, dt, 1500);
      } else if (!open && levelDb < floorDb + VOICE_GATE_OPEN_DB) {
        floorDb = ease(floorDb, levelDb, dt, 4000);
      }

      const above = levelDb - floorDb;
      const wantOpen = open ? above > VOICE_GATE_CLOSE_DB : above > VOICE_GATE_OPEN_DB;
      if (wantOpen === open) {
        pendingMs = 0;
      } else {
        pendingMs += dt;
        if (pendingMs >= (open ? VOICE_GATE_CLOSE_MS : VOICE_GATE_OPEN_MS)) {
          open = wantOpen;
          pendingMs = 0;
        }
      }

      return open ? dbToMeter(levelDb) : 0;
    },
    isOpen: () => open,
    reset() {
      floorDb = null;
      levelDb = VOICE_DB_FLOOR;
      open = false;
      pendingMs = 0;
      elapsedMs = 0;
    },
  };
}

export function timeDomainRms(data: ArrayLike<number>) {
  if (data.length === 0) {
    return 0;
  }
  let sum = 0;
  for (let i = 0; i < data.length; i += 1) {
    sum += data[i] * data[i];
  }
  return Math.sqrt(sum / data.length);
}
