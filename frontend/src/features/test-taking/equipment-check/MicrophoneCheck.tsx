import { Alert, Button, Stack, Text } from "@mantine/core";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/shared/ui/Icon";
import { holdSpeakingMic, releaseSpeakingMic } from "@/features/question-types/engines/speaking/speakingMic";
import { SpeakingResponseMeter } from "@/features/question-types/engines/speaking/SpeakingResponseMeter";
import { VoiceLevelMeter } from "./VoiceLevelMeter";
import {
  createVoiceGate,
  followVoiceMeter,
  timeDomainRms,
  voiceLevelBandHysteresis,
  type VoiceLevelBand,
} from "./voiceLevel";

const COUNTDOWN_SECONDS = 3;
const READ_SECONDS = 20;
const GOOD_TOTAL_MS = 1500;
const SAMPLE_PASSAGE =
  "On weekday mornings the campus café is already full. Students order coffee, open their laptops, and talk about the lecture they have just left. The room is noisy, but everyone seems used to working this way.";

type Phase = "idle" | "countdown" | "live";

type MicrophoneCheckProps = {
  onReadyChange: (ready: boolean) => void;
};

export function MicrophoneCheck({ onReadyChange }: MicrophoneCheckProps) {
  const [error, setError] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [starting, setStarting] = useState(false);
  const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS);
  const [readLeft, setReadLeft] = useState(READ_SECONDS);
  const [level, setLevel] = useState(0);
  const [band, setBand] = useState<VoiceLevelBand>("silent");
  const [ready, setReady] = useState(false);
  const heldRef = useRef(false);
  const readyRef = useRef(false);
  const startingRef = useRef(false);
  const phaseRef = useRef<Phase>("idle");
  const frameRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const silentRef = useRef<GainNode | null>(null);
  const dataRef = useRef<Float32Array<ArrayBuffer> | null>(null);
  const smoothedRef = useRef(0);
  const holdRef = useRef(0);
  const lastFrameRef = useRef(0);
  const gateRef = useRef(createVoiceGate());
  const bandRef = useRef<VoiceLevelBand>("silent");

  phaseRef.current = phase;

  const markReady = () => {
    if (readyRef.current) {
      return;
    }
    readyRef.current = true;
    setReady(true);
    onReadyChange(true);
  };

  const stopMeter = () => {
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    try {
      sourceRef.current?.disconnect();
      analyserRef.current?.disconnect();
      silentRef.current?.disconnect();
    } catch {
    }
    sourceRef.current = null;
    analyserRef.current = null;
    silentRef.current = null;
    dataRef.current = null;
    const context = contextRef.current;
    contextRef.current = null;
    if (context) {
      void context.close();
    }
    if (heldRef.current) {
      releaseSpeakingMic();
      heldRef.current = false;
    }
    smoothedRef.current = 0;
    holdRef.current = 0;
    gateRef.current.reset();
    bandRef.current = "silent";
    setBand("silent");
    setLevel(0);
  };

  const tick = (now: number) => {
    const analyser = analyserRef.current;
    const data = dataRef.current;
    if (!analyser || !data) {
      return;
    }
    const previous = lastFrameRef.current || now;
    const dt = Math.min(80, Math.max(0, now - previous));
    lastFrameRef.current = now;
    analyser.getFloatTimeDomainData(data);
    const next = gateRef.current.update(timeDomainRms(data), dt);
    smoothedRef.current = followVoiceMeter(smoothedRef.current, next, dt);
    const nextBand = voiceLevelBandHysteresis(bandRef.current, smoothedRef.current);
    if (nextBand !== bandRef.current) {
      bandRef.current = nextBand;
      setBand(nextBand);
    }
    setLevel(smoothedRef.current);
    const speech =
      phaseRef.current === "live"
      && !readyRef.current
      && gateRef.current.isOpen()
      && nextBand === "good";
    if (speech) {
      holdRef.current += dt;
      if (holdRef.current >= GOOD_TOTAL_MS) {
        markReady();
      }
    }
    frameRef.current = window.requestAnimationFrame(tick);
  };

  const startListening = async () => {
    if (startingRef.current || phaseRef.current !== "idle") {
      return;
    }
    startingRef.current = true;
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Recording is not supported in this browser. Try Chrome, Firefox, Edge or Safari.");
      startingRef.current = false;
      return;
    }
    setStarting(true);
    stopMeter();
    heldRef.current = true;
    try {
      const stream = await holdSpeakingMic();
      const Ctor = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) {
        setError("Recording is not supported in this browser. Try Chrome, Firefox, Edge or Safari.");
        releaseSpeakingMic();
        heldRef.current = false;
        return;
      }
      const context = new Ctor();
      if (context.state === "suspended") {
        await context.resume();
      }
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      const source = context.createMediaStreamSource(stream);
      const silent = context.createGain();
      silent.gain.value = 0;
      source.connect(analyser);
      analyser.connect(silent);
      silent.connect(context.destination);
      contextRef.current = context;
      analyserRef.current = analyser;
      sourceRef.current = source;
      silentRef.current = silent;
      dataRef.current = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
      smoothedRef.current = 0;
      gateRef.current.reset();
      holdRef.current = 0;
      lastFrameRef.current = 0;
      setCountdown(COUNTDOWN_SECONDS);
      phaseRef.current = "countdown";
      setPhase("countdown");
      frameRef.current = window.requestAnimationFrame(tick);
    } catch {
      if (heldRef.current) {
        releaseSpeakingMic();
        heldRef.current = false;
      }
      setError("Microphone access denied. Allow access in your browser settings and try again.");
    } finally {
      startingRef.current = false;
      setStarting(false);
    }
  };

  useEffect(() => {
    if (phase !== "countdown") {
      return;
    }
    const begin = Date.now();
    setCountdown(COUNTDOWN_SECONDS);
    const id = window.setInterval(() => {
      const left = COUNTDOWN_SECONDS - Math.floor((Date.now() - begin) / 1000);
      if (left <= 0) {
        window.clearInterval(id);
        if (phaseRef.current === "countdown") {
          phaseRef.current = "live";
          setPhase("live");
        }
        return;
      }
      setCountdown(left);
    }, 250);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== "live" || ready) {
      return;
    }
    const begin = Date.now();
    setReadLeft(READ_SECONDS);
    const id = window.setInterval(() => {
      const left = Math.max(0, READ_SECONDS - Math.floor((Date.now() - begin) / 1000));
      setReadLeft(left);
      if (left <= 0) {
        window.clearInterval(id);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [phase, ready]);

  useEffect(() => () => {
    stopMeter();
  }, []);

  const timedOut = phase === "live" && !ready && readLeft <= 0;

  const retry = () => {
    stopMeter();
    phaseRef.current = "idle";
    setPhase("idle");
    setReadLeft(READ_SECONDS);
    void startListening();
  };

  const hint = phase === "idle"
    ? "Allow microphone access, then read the paragraph aloud at a normal volume"
    : phase === "countdown"
      ? "Recording starts after the countdown. Read the paragraph aloud"
      : ready
        ? "Your microphone is ready"
        : timedOut
          ? "We could not hear you. Move closer to the microphone, check that it is not muted and try again"
          : "Read the paragraph aloud at a normal volume. A whisper is not enough";

  return (
    <Stack gap="sm">
      <Text size="md" c="dimmed" fw={500}>
        {hint}
      </Text>
      <Text
        className="iba-test-copy"
        style={{
          fontSize: "var(--mantine-font-size-md)",
          lineHeight: 1.55,
          fontWeight: 500,
        }}
      >
        {SAMPLE_PASSAGE}
      </Text>
      {phase === "idle" ? (
        <Button
          variant="default"
          fullWidth
          leftSection={<Icon name="mic" />}
          loading={starting}
          onClick={() => void startListening()}
        >
          Allow microphone
        </Button>
      ) : null}
      {phase === "countdown" ? (
        <SpeakingResponseMeter
          remainingSeconds={countdown}
          totalSeconds={COUNTDOWN_SECONDS}
          label="Get ready"
          icon="book"
        />
      ) : null}
      {phase === "live" ? (
        <SpeakingResponseMeter
          remainingSeconds={readLeft}
          totalSeconds={READ_SECONDS}
          label="Recording"
          icon="mic"
        />
      ) : null}
      {phase !== "idle" ? <VoiceLevelMeter level={level} band={band} /> : null}
      {error ? (
        <Alert color="red" variant="light" role="alert">
          {error}
        </Alert>
      ) : null}
      {error ? (
        <Button variant="default" fullWidth onClick={() => void startListening()}>
          Try again
        </Button>
      ) : null}
      {timedOut && !error ? (
        <Button variant="default" fullWidth leftSection={<Icon name="mic" />} onClick={retry}>
          Try again
        </Button>
      ) : null}
    </Stack>
  );
}