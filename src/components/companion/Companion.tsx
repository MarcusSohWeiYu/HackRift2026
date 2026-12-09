"use client";

import { useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";
import { useAutoListen } from "@/hooks/useAutoListen";
import { Camera, CameraOff, Check, Mic, MicOff, Play, RotateCcw, Settings, Volume2, X } from "lucide-react";
import { CLOUD_VOICE, CONFIRM_IDLE_MS, VOICE_SAMPLE, VOICES } from "@/config";
import { toast } from "sonner";
import { useMicRecorder } from "@/hooks/useMicRecorder";
import { useSession } from "@/hooks/useSession";
import { useSpeaker } from "@/hooks/useSpeaker";
import { confirm, control, sendFrame } from "@/lib/api";
import { shown } from "@/lib/pipeline";
import { clearSavedVoice, speak } from "@/lib/tts/speak";
import { cn } from "@/lib/utils";

/**
 * The phone on the wheelchair (D-033): the wearer's mic, the private "Say this?" check, Yes/No, and the
 * loud voice for the other person. The glasses (another phone, or the XIAO) are only the camera.
 */
export function Companion() {
  const { connected, state: s } = useSession("companion");
  useSpeaker(s);
  const mic = useMicRecorder();

  const glasses = connected && s.glasses.connected;
  const c = s.result?.candidates?.[s.index];
  // Only finished cards can be answered; the first one shows while the others still stream in.
  const confirmable = connected && s.phase === "confirming" && !s.verdict && !s.exhausted && !!c && s.index < shown(s);
  const ready = connected && (s.phase === "idle" || s.phase === "error" || (s.phase === "confirming" && s.exhausted));
  const listening = mic.status === "requesting" || mic.status === "recording";
  // Holding to speak over "Say this?" drops it and starts a new turn.
  // Mute: no listening at all (always-listening and hold to speak) until unmuted.
  const [muted, setMuted] = useState(false);
  const canHold = (ready || confirmable) && !muted;
  // Always listening by default (D-034); the hold button stays as a fallback for noisy places.
  const [always, setAlways] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const cameraOff = !!s.glasses.cameraOff;
  const [quietUntil, setQuietUntil] = useState(0);

  // With glasses the recording goes with their next frame; without, it's a capture with no picture.
  const sendClip = (r: { audio: string; mime: string }) => {
    if (glasses) control({ action: "capture-request", audio: r.audio, audioMime: r.mime });
    else sendFrame({ kind: "capture", pointing: false, audio: r.audio, audioMime: r.mime });
  };
  const [holding, setHolding] = useState(false);
  const send = useEffectEvent((r: NonNullable<typeof mic.recording>) => {
    sendClip(r);
    mic.clear();
    queueMicrotask(() => setHolding(false)); // tap mode: the clip can also end at the time limit
  });
  useEffect(() => {
    if (mic.recording) send(mic.recording);
  }, [mic.recording]);

  // Pause while Voca speaks (it must not hear itself) and a moment after; while it thinks or asks, clips are context only.
  const wasSpeaking = s.phase === "speaking";
  useEffect(() => {
    if (!wasSpeaking) return;
    return () => setQuietUntil(Date.now() + 1200);
  }, [wasSpeaking]);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (quietUntil <= Date.now()) return;
    const id = setTimeout(() => setNow(Date.now()), quietUntil - Date.now());
    return () => clearTimeout(id);
  }, [quietUntil]);
  // The wearer's voice level, set on this phone: quieter clips (other people, farther away) are context only.
  const wearerLevel = useSyncExternalStore(onLevelChange, savedLevel, () => 0);
  // Holding to speak: always-listening lets go of the mic first (iPhone won't open it twice).
  const startHold = useEffectEvent(() => void mic.start());
  useEffect(() => {
    if (holding) startHold();
  }, [holding]);
  // Always listening hears everyone: the wearer's clips start a turn, the rest is what the other person said.
  const onAutoClip = (r: { audio: string; mime: string }, wearer: boolean) =>
    ready && wearer ? sendClip(r) : control({ action: "context", audio: r.audio, audioMime: r.mime });
  const auto = useAutoListen(always && !muted && s.phase !== "speaking" && !holding, !listening && now >= quietUntil, onAutoClip, wearerLevel);
  const [calibrating, setCalibrating] = useState(false);
  const setMyLevel = async () => {
    setCalibrating(true);
    toast("Say a sentence now…");
    const lvl = await auto.calibrate();
    setCalibrating(false);
    if (lvl) {
      chooseLevel(lvl);
      toast.success("Voice level set: quieter voices are ignored");
    } else toast.error("Didn't hear you. Try again, closer to the phone.");
  };

  // "Say this?" with no touch for a while: the wearer has moved on, so drop it.
  const [touchedAt, setTouchedAt] = useState(0);
  useEffect(() => {
    if (!confirmable || listening) return;
    const id = setTimeout(() => control({ action: "dismiss" }), CONFIRM_IDLE_MS);
    return () => clearTimeout(id);
  }, [confirmable, listening, s.run, s.index, touchedAt]);

  // The wearer's voice, remembered on this phone and sent again whenever the server (re)connects.
  const voice = useSyncExternalStore(onVoiceChange, savedVoice, () => VOICES[0].name);
  useEffect(() => {
    if (connected) control({ action: "voice", voice });
  }, [connected, voice]);
  // "Auto-speak clear speech": off by default, so every sentence waits for a Yes.
  const autoSpeak = useSyncExternalStore(onAutoSpeakChange, savedAutoSpeak, () => false);
  useEffect(() => {
    if (connected) control({ action: "auto-speak", on: autoSpeak });
  }, [connected, autoSpeak]);
  const [sampling, setSampling] = useState(false);
  const playSample = async () => {
    setSampling(true);
    try {
      await speak({ text: VOICE_SAMPLE, lang: "en", audioUrl: `/api/tts?sample=${encodeURIComponent(voice)}` }, 8000);
    } catch (e) {
      toast.error((e as Error).message);
    }
    setSampling(false);
  };

  useEffect(() => {
    if (mic.status === "denied") toast.error("Microphone blocked. Allow it in Safari's site settings.");
    if (mic.status === "unavailable") toast.error("Couldn't open the microphone. Try again.");
  }, [mic.status]);

  useEffect(() => {
    navigator.wakeLock?.request("screen").catch(() => {});
  }, []);

  // Tap mode (a setting) for people who can't hold a press: tap to start, tap again to stop.
  const tapMode = useSyncExternalStore(onTapModeChange, savedTapMode, () => false);
  const talk = tapMode
    ? {
        onClick: () => (listening ? (setHolding(false), mic.stop()) : canHold && (holding ? void mic.start() : setHolding(true))),
        onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
      }
    : {
        onPointerDown: () => canHold && setHolding(true),
        onPointerUp: () => (setHolding(false), mic.stop()),
        onPointerCancel: () => (setHolding(false), mic.stop()),
        onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
      };

  let body: React.ReactNode;
  if (!connected) body = <Status title="Connecting to Voca…" />;
  else if (listening) body = <Status title="Listening…" sub="Let go to send" tone="text-red-600" />;
  else if (s.phase === "capturing" || s.phase === "analysing")
    // The first guess shows as soon as it streams in; the Yes/No card follows when all guesses are in.
    body = (
      <Status
        title={s.result?.candidates?.[0]?.text ? `"${s.result.candidates[0].text}"` : "Thinking…"}
        sub={s.result?.transcript_guess ? `Heard: "${s.result.transcript_guess}"` : undefined}
      />
    );
  else if (s.phase === "speaking" && s.spoken)
    body = (
      <div className="flex flex-col items-center gap-3 text-center">
        <Volume2 className="size-10 text-emerald-600" aria-hidden />
        <p className="text-3xl leading-tight font-semibold text-balance">{s.spoken.text}</p>
      </div>
    );
  else if (confirmable)
    body = (
      <div className="flex w-full flex-col items-center gap-4 text-center">
        <p className="text-sm tracking-wide text-muted-foreground uppercase">
          Say this? {s.index + 1} / {s.result?.candidates?.length}
        </p>
        <p className="text-6xl leading-none" aria-hidden>
          {c.icon}
        </p>
        <p className="text-3xl leading-tight font-semibold text-balance">{c.text}</p>
        <div className="mt-2 grid w-full grid-cols-2 gap-3">
          <button className="flex h-20 items-center justify-center gap-2 rounded-2xl bg-muted text-2xl font-semibold" onClick={() => confirm("shake")}>
            <X className="size-7" /> No
          </button>
          <button className="flex h-20 items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-2xl font-semibold text-white" onClick={() => confirm("nod")}>
            <Check className="size-7" /> Yes
          </button>
        </div>
        <p className="text-sm text-muted-foreground">{glasses ? "Or nod / shake the glasses" : " "}</p>
      </div>
    );
  else if (s.phase === "confirming" && (s.verdict === "no" || s.streaming)) body = <Status title="Next one…" />;
  else if (s.phase === "error") body = <Status title="Voca problem" sub={s.error ?? "Not your speech: try again."} />;
  else if (s.exhausted) body = <Status title="No match" sub="Point again and hold to speak." />;
  else
    body = (
      <Status
        title={muted ? "Muted" : always && auto.status === "hearing" ? "Hearing you…" : always ? (glasses ? "Point and speak" : "Just speak") : glasses ? `Point, then ${tapMode ? "tap" : "hold"} to speak` : tapMode ? "Tap to speak" : "Hold to speak"}
        sub={muted ? "Tap the red Muted button to unmute" : always && auto.status === "hearing" ? "Pause when you're done" : s.spoken ? `Last said: "${s.spoken.text}"` : glasses ? "Glasses connected" : "No glasses: speech only"}
        tone={!muted && always && auto.status === "hearing" ? "text-red-600" : undefined}
      />
    );

  // Settings open from the top bar on any screen (a card, "Thinking…", hearing), not only when idle.
  const settings = (
    <div className="flex flex-col gap-5 text-base">
      <label className="flex items-center gap-3">
        <input type="checkbox" className="size-5" checked={!muted} onChange={(e) => setMuted(!e.target.checked)} />
        Microphone on{auto.status === "denied" ? " (blocked: allow it in Safari's site settings)" : ""}
      </label>
      <label className="flex items-center gap-3">
        <input type="checkbox" className="size-5" checked={!cameraOff} disabled={!connected} onChange={(e) => control({ action: "camera", on: e.target.checked })} />
        Glasses camera on{glasses || cameraOff ? "" : " (no glasses connected)"}
      </label>
      {CLOUD_VOICE && (
        <div className="flex items-center gap-2">
          <label htmlFor="voice" className="text-muted-foreground">
            Voice
          </label>
          <select id="voice" value={voice} onChange={(e) => chooseVoice(e.target.value)} className="h-11 min-w-0 flex-1 rounded-lg border bg-background px-2">
            {VOICES.map((v) => (
              <option key={v.name} value={v.name}>
                {v.label}
              </option>
            ))}
          </select>
          <button className="flex h-11 items-center gap-1 rounded-lg bg-muted px-3 font-medium disabled:opacity-50" onClick={playSample} disabled={sampling}>
            <Play className="size-4" /> {sampling ? "Loading…" : "Hear it"}
          </button>
        </div>
      )}
      <label className="flex items-center gap-3">
        <input type="checkbox" className="size-5" checked={always} onChange={(e) => setAlways(e.target.checked)} />
        Always listening (off: hold to speak only)
      </label>
      <label className="flex items-center gap-3">
        <input type="checkbox" className="size-5" checked={tapMode} onChange={(e) => chooseTapMode(e.target.checked)} />
        Tap to speak (tap to start, tap again to stop) instead of holding
      </label>
      <label className="flex items-center gap-3">
        <input type="checkbox" className="size-5" checked={autoSpeak} onChange={(e) => chooseAutoSpeak(e.target.checked)} />
        Auto-speak clear speech (skip &quot;Say this?&quot;)
      </label>
      <div className="flex items-center gap-3">
        <button className="h-11 rounded-lg bg-muted px-3 font-medium disabled:opacity-50" onClick={setMyLevel} disabled={calibrating || !always || muted}>
          {calibrating ? "Listening… say a sentence" : "Set my voice level"}
        </button>
        {wearerLevel > 0 && (
          <button className="text-muted-foreground underline" onClick={() => chooseLevel(0)}>
            Reset
          </button>
        )}
      </div>
      {CLOUD_VOICE && (
        <button className="self-start text-muted-foreground underline" onClick={async () => (await clearSavedVoice(), toast.success("Saved voice cleared"))}>
          Clear saved voice
        </button>
      )}
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-background p-4 select-none" onPointerDown={() => setTouchedAt(Date.now())}>
      <header className="flex items-center justify-between gap-2">
        <span className="text-lg font-semibold">Voca</span>
        <button className="flex size-14 items-center justify-center rounded-full bg-muted" onClick={() => setSettingsOpen(true)} aria-label="Settings">
          <Settings className="size-7" />
        </button>
      </header>
      {/* Big targets: users have limited hand control. */}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <button
          className={cn("flex h-20 items-center justify-center gap-2 rounded-2xl text-xl font-semibold", muted || auto.status === "denied" ? "bg-red-600 text-white" : "bg-emerald-100 text-emerald-800")}
          onClick={() => setMuted((m) => !m)}
          aria-pressed={muted}
        >
          {muted ? <MicOff className="size-8" /> : <Mic className="size-8" />}
          {muted ? "Muted" : auto.status === "denied" ? "Mic blocked" : "Mic on"}
        </button>
        <button
          className={cn(
            "flex h-20 items-center justify-center gap-2 rounded-2xl text-xl font-semibold disabled:opacity-50",
            cameraOff ? "bg-muted text-muted-foreground" : glasses ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800",
          )}
          onClick={() => control({ action: "camera", on: cameraOff })}
          disabled={!connected}
          aria-pressed={!cameraOff}
        >
          {cameraOff ? <CameraOff className="size-8" /> : <Camera className="size-8" />}
          {cameraOff ? "Camera off" : glasses ? "Camera on" : "No camera"}
        </button>
      </div>
      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background p-4" role="dialog" aria-label="Settings">
          <div className="mb-5 flex items-center justify-between">
            <span className="text-xl font-semibold">Settings</span>
            <button className="flex size-14 items-center justify-center rounded-full bg-muted" onClick={() => setSettingsOpen(false)} aria-label="Close settings">
              <X className="size-7" />
            </button>
          </div>
          {settings}
        </div>
      )}
      <main className="flex flex-1 items-center justify-center py-6" aria-live="polite">
        {body}
      </main>
      {s.phase === "error" || s.exhausted ? (
        <button className="mb-3 flex h-12 items-center justify-center gap-2 rounded-xl bg-muted font-medium" onClick={() => control({ action: "retry" })}>
          <RotateCcw className="size-5" /> Try the same recording again
        </button>
      ) : null}
      <button
        {...talk}
        disabled={!canHold && !listening}
        className={cn(
          "flex h-28 touch-none items-center justify-center gap-3 rounded-3xl text-2xl font-semibold text-white transition-colors disabled:opacity-40",
          listening ? "bg-red-600" : "bg-foreground text-background",
        )}
      >
        <Mic className="size-8" />
        {listening ? `${tapMode ? "Tap to stop · " : "Listening "}${(mic.elapsed / 1000).toFixed(1)}s` : muted ? "Muted" : tapMode ? "Tap to speak" : "Hold to speak"}
      </button>
    </div>
  );
}

const VOICE_KEY = "voca-voice";
function savedVoice() {
  try {
    const v = localStorage.getItem(VOICE_KEY);
    if (v && VOICES.some((x) => x.name === v)) return v;
  } catch {}
  return VOICES[0].name;
}
function onVoiceChange(cb: () => void) {
  window.addEventListener("voca-voice", cb);
  return () => window.removeEventListener("voca-voice", cb);
}
function chooseVoice(v: string) {
  try {
    localStorage.setItem(VOICE_KEY, v);
  } catch {}
  window.dispatchEvent(new Event("voca-voice"));
}

const AUTO_KEY = "voca-auto-speak";
function savedAutoSpeak() {
  try {
    return localStorage.getItem(AUTO_KEY) === "1";
  } catch {
    return false;
  }
}
function onAutoSpeakChange(cb: () => void) {
  window.addEventListener(AUTO_KEY, cb);
  return () => window.removeEventListener(AUTO_KEY, cb);
}
function chooseAutoSpeak(on: boolean) {
  try {
    localStorage.setItem(AUTO_KEY, on ? "1" : "0");
  } catch {}
  window.dispatchEvent(new Event(AUTO_KEY));
}

const TAP_KEY = "voca-tap-to-speak";
function savedTapMode() {
  try {
    return localStorage.getItem(TAP_KEY) === "1";
  } catch {
    return false;
  }
}
function onTapModeChange(cb: () => void) {
  window.addEventListener(TAP_KEY, cb);
  return () => window.removeEventListener(TAP_KEY, cb);
}
function chooseTapMode(on: boolean) {
  try {
    localStorage.setItem(TAP_KEY, on ? "1" : "0");
  } catch {}
  window.dispatchEvent(new Event(TAP_KEY));
}

const LEVEL_KEY = "voca-voice-level";
function savedLevel() {
  try {
    return Number(localStorage.getItem(LEVEL_KEY)) || 0;
  } catch {
    return 0;
  }
}
function onLevelChange(cb: () => void) {
  window.addEventListener(LEVEL_KEY, cb);
  return () => window.removeEventListener(LEVEL_KEY, cb);
}
function chooseLevel(level: number) {
  try {
    if (level) localStorage.setItem(LEVEL_KEY, String(level));
    else localStorage.removeItem(LEVEL_KEY);
  } catch {}
  window.dispatchEvent(new Event(LEVEL_KEY));
}

function Status({ title, sub, tone }: { title: string; sub?: string; tone?: string }) {
  return (
    <div className="text-center">
      <p className={cn("text-3xl font-semibold text-balance", tone)}>{title}</p>
      {sub && <p className="mt-2 text-lg text-muted-foreground text-balance">{sub}</p>}
    </div>
  );
}
