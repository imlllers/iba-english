import { Alert, Button, Group, Slider, Stack, Text } from "@mantine/core";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/shared/ui/Icon";
import { SpeakingResponseMeter } from "@/features/question-types/engines/speaking/SpeakingResponseMeter";
import { HEADSET_CHECK_SAMPLE_SRC } from "./headsetCheckSample";

type AudioVolumeCheckProps = {
  onReadyChange: (ready: boolean) => void;
};

export function AudioVolumeCheck({ onReadyChange }: AudioVolumeCheckProps) {
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(80);
  const [duration, setDuration] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const readyRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  const markReady = () => {
    if (readyRef.current) {
      return;
    }
    readyRef.current = true;
    onReadyChange(true);
  };

  const ensureAudio = () => {
    if (audioRef.current) {
      return audioRef.current;
    }
    const audio = new Audio(HEADSET_CHECK_SAMPLE_SRC);
    audio.loop = true;
    audio.preload = "auto";
    audio.volume = volumeRef.current / 100;
    audioRef.current = audio;
    return audio;
  };

  const applyVolume = (next: number) => {
    const clamped = Math.min(100, Math.max(0, next));
    setVolume(clamped);
    if (audioRef.current) {
      audioRef.current.volume = clamped / 100;
    }
  };

  const stopPlayback = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setPlaying(false);
    setRemaining(duration);
  };

  const togglePlayback = async () => {
    setError("");
    if (playing) {
      stopPlayback();
      return;
    }
    const audio = ensureAudio();
    try {
      await audio.play();
      const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
      setDuration(total);
      setRemaining(total);
      setPlaying(true);
      markReady();
    } catch {
      setError("Could not play the sample. Check your speakers or headphones and try again.");
      stopPlayback();
    }
  };

  useEffect(() => {
    const audio = ensureAudio();
    const readDuration = () => {
      const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
      if (total <= 0) {
        return;
      }
      setDuration(total);
      if (audio.paused) {
        setRemaining(total);
      }
    };
    audio.addEventListener("loadedmetadata", readDuration);
    audio.addEventListener("durationchange", readDuration);
    readDuration();
    return () => {
      audio.removeEventListener("loadedmetadata", readDuration);
      audio.removeEventListener("durationchange", readDuration);
    };
  }, []);

  useEffect(() => {
    if (!playing) {
      return;
    }
    const audio = audioRef.current;
    if (!audio) {
      return;
    }
    const sync = () => {
      const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration;
      if (total > 0 && total !== duration) {
        setDuration(total);
      }
      const left = total > 0 ? Math.max(0, total - (audio.currentTime % total)) : 0;
      setRemaining(left);
    };
    audio.addEventListener("timeupdate", sync);
    sync();
    return () => {
      audio.removeEventListener("timeupdate", sync);
    };
  }, [playing, duration]);

  useEffect(() => () => {
    const audio = audioRef.current;
    audioRef.current = null;
    if (audio) {
      audio.pause();
      audio.src = "";
    }
  }, []);

  const totalSeconds = Math.max(1, Math.round(duration) || 1);

  return (
    <Stack gap="sm">
      <Text size="md" c="dimmed" fw={500}>
        Play the sample and adjust the volume until it sounds comfortable
      </Text>
      <SpeakingResponseMeter
        remainingSeconds={playing ? remaining : duration || remaining}
        totalSeconds={totalSeconds}
        label="Playing"
        icon="volume"
      />
      <Button
        variant="default"
        fullWidth
        leftSection={<Icon name={playing ? "stop" : "volume"} />}
        onClick={() => void togglePlayback()}
      >
        {playing ? "Stop sample" : "Play sample"}
      </Button>
      <Group gap="md" wrap="nowrap" align="center">
        <Slider
          flex={1}
          min={0}
          max={100}
          step={1}
          value={volume}
          label={null}
          aria-label="Volume"
          onChange={applyVolume}
          styles={{ track: { cursor: "pointer" } }}
        />
        <Text size="sm" fw={600} style={{ fontVariantNumeric: "tabular-nums", minWidth: "4ch", whiteSpace: "nowrap" }}>
          {volume}%
        </Text>
      </Group>
      {error ? (
        <Alert color="red" variant="light" role="alert">{error}</Alert>
      ) : null}
    </Stack>
  );
}