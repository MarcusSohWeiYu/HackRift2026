"use client";

import { useEffect, useState } from "react";

const BARS = 64;

/** Decode base64 audio into BARS peak values (0..1). null while decoding or when there's no audio; "error" if undecodable. */
export function useWaveform(audio: string | undefined): number[] | "error" | null {
  const [state, setState] = useState<{ key: string; bars: number[] | "error" } | null>(null);

  useEffect(() => {
    if (!audio) return;
    let cancelled = false;
    const bytes = Uint8Array.from(atob(audio), (c) => c.charCodeAt(0));
    // OfflineAudioContext decodes without needing a user gesture.
    new OfflineAudioContext(1, 1, 44100)
      .decodeAudioData(bytes.buffer)
      .then((buf) => {
        const data = buf.getChannelData(0);
        const step = Math.max(1, Math.floor(data.length / BARS));
        const peaks = Array.from({ length: BARS }, (_, i) => {
          let m = 0;
          for (let j = i * step; j < Math.min((i + 1) * step, data.length); j++) m = Math.max(m, Math.abs(data[j]));
          return m;
        });
        const top = Math.max(...peaks, 0.01);
        if (!cancelled) setState({ key: audio, bars: peaks.map((p) => p / top) });
      })
      .catch(() => {
        if (!cancelled) setState({ key: audio, bars: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [audio]);

  return audio && state?.key === audio ? state.bars : null;
}
