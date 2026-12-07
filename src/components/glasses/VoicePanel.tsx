"use client";

import { Mic, MicOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { config } from "@/config";
import { cn } from "@/lib/utils";
import type { useMicRecorder } from "@/hooks/useMicRecorder";

export type SpeechStyle = "fluent" | "fragments";

type Props = {
  speech: string;
  onSpeech: (text: string) => void;
  style: SpeechStyle;
  onStyle: (style: SpeechStyle) => void;
  canStyle: boolean;
  mic: ReturnType<typeof useMicRecorder>;
};

const secs = (ms: number) => (ms / 1000).toFixed(1);

export function VoicePanel({ speech, onSpeech, style, onStyle, canStyle, mic }: Props) {
  const live = mic.status === "recording";
  const hold = (down: boolean) => (down ? void mic.start() : mic.stop());
  const isHoldKey = (k: string) => k === " " || k === "Enter";

  return (
    <Card>
      <CardHeader>
        <CardTitle>What they say</CardTitle>
        <CardDescription>Sent as text, unless a recording exists.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center gap-1 self-start rounded-lg bg-muted p-0.5" role="group" aria-label="Speech preset">
          {(["fluent", "fragments"] as const).map((s) => (
            <Button
              key={s}
              size="sm"
              variant="ghost"
              aria-pressed={style === s}
              disabled={!canStyle}
              onClick={() => onStyle(s)}
              className="aria-pressed:bg-background aria-pressed:shadow-sm"
            >
              {s === "fluent" ? "Fluent" : "Fragments"}
            </Button>
          ))}
        </div>
        <label className="sr-only" htmlFor="speech">
          What the wearer says
        </label>
        <textarea
          id="speech"
          rows={2}
          value={speech}
          onChange={(e) => onSpeech(e.target.value)}
          placeholder="e.g. one teh peng less sweet"
          disabled={!!mic.recording}
          className="w-full resize-none rounded-lg border border-input bg-transparent px-2.5 py-2 text-base outline-none transition-colors duration-150 placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
        />

        <div className="flex items-center gap-3">
          <Button
            variant={live ? "destructive" : "outline"}
            size="lg"
            aria-pressed={live}
            disabled={mic.status === "unavailable"}
            className={cn("min-w-36 touch-none select-none", live && "ring-3 ring-destructive/20")}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              hold(true);
            }}
            onPointerUp={() => hold(false)}
            onPointerCancel={() => hold(false)}
            onLostPointerCapture={() => hold(false)}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => {
              if (!isHoldKey(e.key)) return;
              e.preventDefault();
              e.stopPropagation();
              if (!e.repeat) hold(true);
            }}
            onKeyUp={(e) => {
              if (!isHoldKey(e.key)) return;
              e.preventDefault();
              e.stopPropagation();
              hold(false);
            }}
          >
            {mic.status === "denied" || mic.status === "unavailable" ? <MicOff /> : <Mic />}
            {live ? "Recording…" : mic.status === "requesting" ? "Allow mic…" : "Hold to talk"}
          </Button>
          <div className="min-w-0 flex-1">
            <Progress value={mic.level} aria-label="Mic level" />
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {live ? `${secs(mic.elapsed)} / ${secs(config.maxRecordMs)} s` : `Up to ${secs(config.maxRecordMs)} s`}
            </p>
          </div>
        </div>

        {mic.status === "denied" && (
          <p role="alert" className="text-sm text-destructive">
            Microphone blocked. Click the site settings icon left of the address bar, allow Microphone, then hold
            the button again. Text is sent meanwhile.
          </p>
        )}
        {mic.status === "unavailable" && (
          <p role="alert" className="text-sm text-destructive">
            No microphone available (or this browser can&apos;t record). Text is sent instead.
          </p>
        )}

        {mic.recording && (
          <div className="flex flex-col gap-2 rounded-lg bg-muted/60 p-2.5">
            <div className="flex items-center gap-2">
              <audio src={mic.recording.url} controls className="h-8 min-w-0 flex-1" />
              <Button variant="ghost" size="icon" aria-label="Delete recording" onClick={mic.clear}>
                <Trash2 />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Captures send this {secs(mic.recording.ms)} s recording ({mic.recording.mime}). Delete it to send the
              text instead.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
