"use client";

import { Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { fileToClip, MAX_CLIP_SEC } from "@/lib/audioFile";

export type Clip = { audio: string; mime: string };

/** Pick an audio file (and optionally which part), then send it as if it had been spoken. */
export function UploadClip({
  canSend,
  onSend,
}: {
  canSend: boolean;
  onSend: (clip: Clip) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [start, setStart] = useState("0");
  const [length, setLength] = useState(String(MAX_CLIP_SEC));
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const clip = await fileToClip(
        file,
        Number(start) || 0,
        Number(length) || MAX_CLIP_SEC,
      );
      onSend(clip);
    } catch (e) {
      toast.error(
        e instanceof Error && e.message.startsWith("That part")
          ? e.message
          : "Couldn't read that audio file. Try a WAV, MP3 or M4A.",
      );
    } finally {
      setBusy(false);
    }
  };

  const num = "w-16 rounded-md border bg-background px-2 py-1 text-base";
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed p-2 text-base">
      <input
        type="file"
        accept="audio/*,.wav,.mp3,.m4a,.ogg,.webm,.flac"
        aria-label="Audio file"
        className="max-w-56 text-base file:mr-2 file:rounded-md file:border file:bg-muted file:px-2 file:py-1"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
      />
      <label className="flex items-center gap-1 text-muted-foreground">
        start
        <input
          type="number"
          min={0}
          step={0.5}
          value={start}
          onChange={(e) => setStart(e.target.value)}
          className={num}
        />
        s
      </label>
      <label className="flex items-center gap-1 text-muted-foreground">
        length
        <input
          type="number"
          min={1}
          max={MAX_CLIP_SEC}
          step={0.5}
          value={length}
          onChange={(e) => setLength(e.target.value)}
          className={num}
        />
        s
      </label>
      <Button
        size="sm"
        disabled={!file || !canSend || busy}
        onClick={() => void send()}
      >
        <Upload aria-hidden />
        {busy ? "Reading…" : "Send clip"}
      </Button>
    </div>
  );
}
