"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Camera, CameraOff, ExternalLink, Hand, MoveHorizontal, MoveVertical, PointerOff, ScanLine, Volume2, VolumeOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Kbd } from "@/components/ui/kbd";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { config } from "@/config";
import { createImuGestureDetector } from "@/lib/gesture";
import { estimateShift, shiftToRates, toGray } from "@/lib/gesture/camera";
import { drawCover, drawMarker, encodeJpeg } from "@/lib/glasses/sim/frame";
import { GESTURE_MS, gestureAngle, gestureRate, idleNoise, motionFrom } from "@/lib/glasses/sim/imuSynth";
import { SCENARIOS, type Scenario } from "@/lib/glasses/sim/presets";
import { drawScene, nearestItem, SCENE_H, SCENE_W, SCENES, type Point, type SceneId } from "@/lib/glasses/sim/scenes";
import type { ConfirmBody, FrameUpload, Gesture, GlassesInfo, ImuSample, SessionState, StreamEvents } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EarpieceStatus, type ServerLink } from "./EarpieceStatus";
import { useMicRecorder } from "@/hooks/useMicRecorder";
import { EMPTY_SESSION } from "@/hooks/useSession";
import { useSpeaker } from "@/hooks/useSpeaker";
import { VoicePanel, type SpeechStyle } from "./VoicePanel";

type Source = SceneId | "webcam";
type CamState = "off" | "starting" | "live" | "denied" | "unavailable" | "insecure";

/** Who this page is to the dashboard. The phone simulates the glasses; a laptop webcam is a real camera. */
const DEVICES = {
  bench: { id: "bench", name: "Test bench", simulated: true },
  phone: { id: "phone", name: "Phone", simulated: true },
  webcam: { id: "webcam", name: "Laptop webcam", simulated: false },
} satisfies Record<string, GlassesInfo>;
const PREVIEW_QUALITY = 0.6;
/** FrameUpload.motion averages the gyro over this window. */
const MOTION_WINDOW_MS = 200;
/** How long the detected gesture stays on screen. */
const DETECTED_MS = 2500;
const RECONNECT_MS = 2000;
/** Camera head tracking (D-024): small grey copy of the view, max slide per frame, lens field of view. */
const CAM_W = 96;
const CAM_H = 54;
const CAM_MAX_SHIFT = 10;
const CAM_HFOV_DEG = 65;
/** Camera rates older than this count as no reading (camera off or stalled). */
const CAM_STALE_MS = 250;

const post = (path: string, body: FrameUpload | ConfirmBody) =>
  fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
/** Head-motion preview: % of the viewport the scene shifts per degree of head rotation. */
const SHIFT_PCT_PER_DEG = 0.3;
const SOURCE_ITEMS = [...SCENES.map((s) => ({ value: s.id as Source, label: s.label })), { value: "webcam" as Source, label: "Camera (phone or webcam)" }];

const isEditable = (el: EventTarget | null) =>
  el instanceof HTMLElement &&
  (el.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT", "AUDIO"].includes(el.tagName) ||
    !!el.closest("[role=listbox],[role=combobox],[role=option]"));

/** `bench`: the desktop test bench (drawn scenes, typed speech, Nod/Shake). Otherwise the camera-only lens view. */
export function GlassesSimulator({ bench = false }: { bench?: boolean }) {
  const first = SCENARIOS[0];
  const [source, setSource] = useState<Source>(first.scene);
  const [cam, setCam] = useState<CamState>("off");
  const [pointing, setPointing] = useState(true);
  const [point, setPoint] = useState<Point | null>(first.point);
  const [scenario, setScenario] = useState<Scenario | null>(first);
  const [style, setStyle] = useState<SpeechStyle>("fluent");
  const [speech, setSpeech] = useState(first.speech);
  const [session, setSession] = useState<SessionState | null>(null);
  const [link, setLink] = useState<ServerLink>("connecting");
  const [gesture, setGesture] = useState<Gesture | null>(null);
  const [detected, setDetected] = useState<{ kind: Gesture; sent: "ok" | "failed" | "sending" } | null>(null);
  const [flash, setFlash] = useState(false);
  const [lastSent, setLastSent] = useState<string | null>(null);
  /** Debug strip (D-029): what the last capture sent and how the server answered. Hidden in the bench. */
  const [dbg, setDbg] = useState<DebugSend | null>(null);
  const [debugOn, setDebugOn] = useState(true);
  const previews = useRef({ sent: 0, failed: 0 });
  // Off by default: the dashboard speaks. Turn on to test the phone or simulator alone.
  const [speakHere, setSpeakHere] = useState(false);
  const [lens, setLens] = useState(false);
  const device = useRef<GlassesInfo>(DEVICES.bench);
  const [lensTapped, setLensTapped] = useState(false);
  /** Phone on its own: hold the screen to talk, the prompt shows on screen, nod/shake to answer, the phone speaks. */
  const [phoneAlone, setPhoneAlone] = useState(false);
  /** A phone stands in for the glasses and shows the glasses mock-up; a laptop webcam IS the glasses camera, shown plain. */
  const [onPhone, setOnPhone] = useState(false);
  /** Glasses-frame mock-up over the lens view; on by default, toggled with the "frame" button and kept on this device. */
  const [frameOn, setFrameOn] = useState(true);
  useEffect(() => {
    try {
      if (localStorage.getItem("voca-glasses-frame") === "off") queueMicrotask(() => setFrameOn(false));
    } catch {}
  }, []);
  const toggleFrame = () =>
    setFrameOn((on) => {
      try {
        localStorage.setItem("voca-glasses-frame", on ? "off" : "on");
      } catch {}
      return !on;
    });
  const mic = useMicRecorder();
  const speaker = useSpeaker(session ?? EMPTY_SESSION, speakHere);

  const detector = useRef(createImuGestureDetector(config.imu));
  const recentImu = useRef<ImuSample[]>([]);
  const previewBusy = useRef(false);
  const detectedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sourceCanvas = useRef<HTMLCanvasElement | null>(null);
  const drawnScene = useRef<Source | null>(null);
  const displayRef = useRef<HTMLCanvasElement>(null);
  const motionRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const gestureRef = useRef<{ kind: Gesture; start: number } | null>(null);
  const camCanvas = useRef<HTMLCanvasElement | null>(null);
  const camPrev = useRef<{ gray: Uint8Array; t: number } | null>(null);
  /** Head rates the camera saw over the last moment, each for the time up to its `t`. Stands in for a gyroscope. */
  const camRates = useRef<{ pitch: number; yaw: number; t: number }[]>([]);

  const connected = link === "open";
  const marker = pointing ? point : null;
  /** Camera without a marker: the wearer points with a finger and the AI finds it in the picture. */
  const finger = pointing && !marker && source === "webcam";
  const pointingNow = !!marker || finger;
  const armKey = session?.phase === "confirming" && !session.exhausted ? `${session.run}:${session.index}` : null;

  // ─── Camera ────────────────────────────────────────────────────────────────

  const stopWebcam = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  const startWebcam = async () => {
    // Browsers only allow the camera on https or localhost; a phone on http://<laptop-ip> gets none.
    if (!window.isSecureContext) return setCam("insecure");
    setCam("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        // Rear camera on a phone (it looks where the wearer looks); laptops just use their webcam.
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      const v = videoRef.current!;
      v.srcObject = stream;
      await v.play();
      setCam("live");
    } catch (e) {
      stopWebcam();
      setCam((e as DOMException).name === "NotAllowedError" ? "denied" : "unavailable");
    }
  };

  const selectSource = (next: Source) => {
    setSource(next);
    setScenario(null);
    if (next === "webcam") {
      // A real camera sees the wearer's finger, so start in finger mode (no marker).
      setPoint(null);
      setPointing(true);
      void startWebcam();
    } else {
      stopWebcam();
      setCam("off");
    }
  };

  // /glasses: only the camera behind a glasses frame. A phone is the glasses simulator; a laptop sends its webcam.
  // Speech and answers come from the dashboard, so the phone sends none of its own.
  const cameraOnPhone = useEffectEvent(() => {
    if (bench) return;
    const phone = matchMedia("(pointer: coarse)").matches;
    device.current = phone ? DEVICES.phone : DEVICES.webcam;
    setOnPhone(phone);
    // Default (D-033): the glasses are only a camera; the companion phone listens, shows and speaks.
    // `?solo`: one phone does everything (hold to talk, prompt on screen, speaks).
    const solo = phone && new URLSearchParams(location.search).has("solo");
    setPhoneAlone(solo);
    setSpeakHere(solo);
    setDebugOn(solo);
    setLens(true);
    setSpeech("");
    selectSource("webcam");
  });
  useEffect(() => {
    const id = setTimeout(cameraOnPhone, 0); // after hydration, so server and client render the same first frame
    return () => clearTimeout(id);
  }, []);

  /** No gyroscope (D-024): head rates come from how far the camera picture slides between frames. */
  const trackCamera = (src: HTMLCanvasElement) => {
    const c = (camCanvas.current ??= Object.assign(document.createElement("canvas"), { width: CAM_W, height: CAM_H }));
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(src, 0, 0, CAM_W, CAM_H);
    const gray = toGray(ctx.getImageData(0, 0, CAM_W, CAM_H).data);
    const now = performance.now();
    const prev = camPrev.current;
    if (prev && now - prev.t < CAM_STALE_MS) {
      const shift = estimateShift(prev.gray, gray, CAM_W, CAM_H, CAM_MAX_SHIFT);
      if (!shift) return; // same camera frame drawn again
      const t = Date.now();
      camRates.current = [...camRates.current.filter((r) => r.t > t - 2 * CAM_STALE_MS), { ...shiftToRates(shift, now - prev.t, CAM_W, CAM_HFOV_DEG), t }];
    }
    camPrev.current = { gray, t: now };
  };

  /** Draws the current source into the offscreen 1280×720 canvas, then the visible one with the marker. */
  const renderFrame = useEffectEvent(() => {
    const src = (sourceCanvas.current ??= Object.assign(document.createElement("canvas"), { width: SCENE_W, height: SCENE_H }));
    const sc = src.getContext("2d")!;
    if (source === "webcam") {
      const v = videoRef.current;
      if (!v || cam !== "live" || !drawCover(sc, v, SCENE_W, SCENE_H)) {
        sc.fillStyle = "#111";
        sc.fillRect(0, 0, SCENE_W, SCENE_H);
      }
      drawnScene.current = "webcam";
      if (cam === "live") trackCamera(src);
    } else if (drawnScene.current !== source) {
      drawScene(sc, source);
      drawnScene.current = source;
    }

    const display = displayRef.current;
    const dc = display?.getContext("2d");
    if (dc) {
      dc.drawImage(src, 0, 0);
      if (marker) drawMarker(dc, marker, SCENE_W, SCENE_H);
    }

    // Head motion: nose down moves the scene up; turning right moves it left.
    const g = gestureRef.current;
    const a = g ? gestureAngle(g.kind, Date.now() - g.start) : null;
    if (motionRef.current) {
      motionRef.current.style.transform = a
        ? `translate(${-a.yaw * SHIFT_PCT_PER_DEG}%, ${-a.pitch * SHIFT_PCT_PER_DEG}%) rotate(${-a.roll}deg)`
        : "";
    }
  });

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      renderFrame();
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => {
      cancelAnimationFrame(raf);
      stopWebcam();
    };
  }, []);

  // ─── Capture ───────────────────────────────────────────────────────────────

  const capture = (tap: boolean) => {
    const src = sourceCanvas.current;
    if (!src) return;
    const rec = mic.recording;
    const text = speech.trim();
    const image = encodeJpeg(src, config.frameMaxPx, config.frameQuality, marker);
    const body: FrameUpload = {
      kind: "capture",
      image,
      pointing: pointingNow,
      ...(marker && { point: marker }),
      motion: motionFrom(recentImu.current, config.imu),
      ...(rec ? { audio: rec.audio, audioMime: rec.mime } : text ? { speechText: text } : {}),
      device: device.current,
    };
    const what = rec ? "recording" : text ? `"${text}"` : "no speech";
    const sent: DebugSend = {
      at: new Date().toLocaleTimeString(),
      imageKB: Math.round((image.length * 3) / 4 / 1024),
      pointing: marker ? "marker" : pointingNow ? "finger" : "none",
      audio: rec ? { ms: Math.round(rec.ms), kb: Math.round((rec.audio.length * 3) / 4 / 1024), mime: rec.mime } : null,
      text: !rec && text ? text : null,
      status: "sending",
    };
    setDbg(sent);
    const kb = Math.round((image.length * 3) / 4 / 1024);
    const label = `${tap ? "Tap + capture" : "Capture (server request)"} at ${new Date().toLocaleTimeString()} · ${kb} KB frame · ${what}`;
    setLastSent(`${label} · sending…`);
    post("/api/frame", body).then(
      (r) => {
        setLastSent(r.ok ? label : `${label} · server answered ${r.status}`);
        setDbg({ ...sent, status: r.ok ? `sent (${r.status})` : `rejected (${r.status})` });
      },
      () => {
        setLastSent(`${label} · not sent, server unreachable`);
        setDbg({ ...sent, status: "server unreachable" });
      },
    );
    setFlash(true);
    setTimeout(() => setFlash(false), 180);
  };

  // Phone alone: a finished recording goes straight out with the current frame.
  const sendPhoneTalk = useEffectEvent(() => {
    capture(true);
    mic.clear();
  });
  useEffect(() => {
    if (phoneAlone && mic.recording) sendPhoneTalk();
  }, [phoneAlone, mic.recording]);

  // ─── Head gestures: camera motion or synthetic gyro → local detector → /api/confirm ─

  const playGesture = (kind: Gesture) => {
    if (gestureRef.current) return;
    gestureRef.current = { kind, start: Date.now() };
    setGesture(kind);
    setTimeout(() => {
      gestureRef.current = null;
      setGesture(null);
    }, GESTURE_MS[kind]);
  };

  const onDetected = useEffectEvent((kind: Gesture) => {
    setDetected({ kind, sent: "sending" });
    clearTimeout(detectedTimer.current);
    const done = (sent: "ok" | "failed") => {
      setDetected({ kind, sent });
      detectedTimer.current = setTimeout(() => setDetected(null), DETECTED_MS);
    };
    post("/api/confirm", { gesture: kind, source: "glasses" }).then(
      (r) => done(r.ok ? "ok" : "failed"),
      () => done("failed"),
    );
  });

  // Re-arm for every new candidate; motion is ignored for candidateDebounceMs after it appears.
  useEffect(() => {
    if (armKey) detector.current.arm(Date.now());
    else detector.current.disarm();
  }, [armKey]);

  useEffect(() => {
    const step = 1000 / config.imu.sampleHz;
    let next = Date.now();
    const id = setInterval(() => {
      const t = Date.now();
      if (t - next > 2000) next = t - config.imu.batchMs; // tab was throttled: skip the gap
      const samples: ImuSample[] = [];
      for (; next <= t; next += step) {
        const g = gestureRef.current;
        // Camera on: the reading covering this moment stands in for the gyro. Otherwise a made-up resting head.
        const cams = camRates.current;
        const c = cams.find((x) => x.t >= next) ?? cams.at(-1);
        const r = c && t - c.t < CAM_STALE_MS ? { pitch: c.pitch, yaw: c.yaw, roll: 0 } : idleNoise(next);
        if (g) {
          const d = gestureRate(g.kind, next - g.start);
          r.pitch += d.pitch;
          r.yaw += d.yaw;
          r.roll += d.roll;
        }
        const round = (x: number) => Math.round(x * 10) / 10;
        samples.push({ t: Math.round(next), pitch: round(r.pitch), yaw: round(r.yaw), roll: round(r.roll) });
      }
      recentImu.current = [...recentImu.current, ...samples].filter((s) => s.t > t - MOTION_WINDOW_MS);
      const g = detector.current.push(samples, t);
      if (g) onDetected(g);
    }, config.imu.batchMs);
    return () => clearInterval(id);
  }, []);

  // ─── Preview stream: one POST in flight at most ────────────────────────────

  const sendPreview = useEffectEvent(() => {
    const src = sourceCanvas.current;
    // Camera switched off on the companion: send nothing, so Voca goes speech-only after glassesTimeoutMs.
    if (!src || previewBusy.current || session?.glasses.cameraOff) return;
    previewBusy.current = true;
    post("/api/frame", {
      kind: "preview",
      image: encodeJpeg(src, config.previewMaxPx, PREVIEW_QUALITY, marker),
      pointing: pointingNow,
      ...(marker && { point: marker }),
      motion: motionFrom(recentImu.current, config.imu),
      device: device.current,
    })
      .then((r) => void (r.ok ? previews.current.sent++ : previews.current.failed++))
      .catch(() => void previews.current.failed++) // the SSE link shows whether the server is up
      .finally(() => (previewBusy.current = false));
  });

  useEffect(() => {
    const id = setInterval(() => sendPreview(), 1000 / config.previewFps);
    return () => clearInterval(id);
  }, []);

  // The companion's camera switch: stop the camera (light goes off) or start it again.
  const cameraOff = !!session?.glasses.cameraOff;
  const applyCameraSwitch = useEffectEvent(() => {
    if (bench || source !== "webcam") return;
    if (cameraOff) {
      stopWebcam();
      setCam("off");
    } else if (cam === "off") void startWebcam();
  });
  useEffect(() => {
    const id = setTimeout(applyCameraSwitch, 0);
    return () => clearTimeout(id);
  }, [cameraOff]);

  // ─── Downlink: Server-Sent Events ──────────────────────────────────────────

  const onCommand = useEffectEvent((cmd: StreamEvents["command"]) => {
    if (cmd.type === "capture-request") capture(false);
  });

  useEffect(() => {
    let es: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const connect = () => {
      es = new EventSource("/api/stream?role=glasses");
      es.onopen = () => setLink("open");
      es.onerror = () => {
        setLink("reconnecting");
        // The browser retries by itself unless the server answered with an error status.
        if (es?.readyState === EventSource.CLOSED) retry = setTimeout(connect, RECONNECT_MS);
      };
      es.addEventListener("state", (e) => setSession(JSON.parse(e.data) as SessionState));
      es.addEventListener("command", (e) => onCommand(JSON.parse(e.data) as StreamEvents["command"]));
    };
    connect();
    return () => {
      clearTimeout(retry);
      es?.close();
    };
  }, []);

  // ─── Keyboard: Space = tap, N = nod, S = shake ─────────────────────────────

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (isEditable(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === " ") {
      e.preventDefault(); // also stops Space from pressing the focused button
      if (e.type === "keydown" && !e.repeat) capture(true);
    } else if (e.type === "keydown" && !e.repeat) {
      if (e.key === "n" || e.key === "N") playGesture("nod");
      if (e.key === "s" || e.key === "S") playGesture("shake");
    }
  });

  useEffect(() => {
    const h = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", h);
    window.addEventListener("keyup", h);
    return () => {
      window.removeEventListener("keydown", h);
      window.removeEventListener("keyup", h);
    };
  }, []);

  // ─── UI handlers ───────────────────────────────────────────────────────────

  const aimAt = (p: Point) => {
    setPoint({ x: Math.min(1, Math.max(0, p.x)), y: Math.min(1, Math.max(0, p.y)) });
    setPointing(true);
  };

  const aimWithFinger = () => {
    setPoint(null);
    setPointing(true);
  };

  const applyScenario = (s: Scenario) => {
    if (source === "webcam") {
      stopWebcam();
      setCam("off");
    }
    setSource(s.scene);
    setScenario(s);
    aimAt(s.point);
    setSpeech(style === "fluent" ? s.speech : s.fragments);
  };

  const changeStyle = (next: SpeechStyle) => {
    setStyle(next);
    if (scenario) setSpeech(next === "fluent" ? scenario.speech : scenario.fragments);
  };

  const target = marker && source !== "webcam" ? nearestItem(source, marker) : null;
  const canTalk = !session || ["idle", "error"].includes(session.phase) || (session.phase === "confirming" && session.exhausted);

  // Kept outside both layouts so switching to the lens view doesn't swap the element the stream plays in.
  const video = <video ref={videoRef} muted playsInline className="pointer-events-none absolute size-px opacity-0" />;

  if (lens)
    return (
      <div
        className="fixed inset-0 touch-none overflow-hidden bg-black select-none"
        onClick={() => {
          setLensTapped(true);
          // iPhone Safari has no page fullscreen; Add to Home Screen opens it without the browser bars.
          document.documentElement.requestFullscreen?.().catch(() => {});
          navigator.wakeLock?.request("screen").catch(() => {});
        }}
        // Hold anywhere to talk; a short tap is too short to record and just goes full screen.
        onPointerDown={() => phoneAlone && canTalk && void mic.start()}
        onPointerUp={() => phoneAlone && mic.stop()}
        onPointerCancel={() => phoneAlone && mic.stop()}
        onContextMenu={(e) => e.preventDefault()}
      >
        {video}
        <canvas
          ref={displayRef}
          width={SCENE_W}
          height={SCENE_H}
          aria-label="Glasses camera view"
          className="block size-full object-cover"
        />
        {frameOn && <GlassesFrame />}
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 bg-white transition-opacity duration-150",
            flash ? "opacity-40" : "opacity-0",
          )}
        />
        {cam !== "live" && <CameraOverlay cam={cam} onRetry={() => void startWebcam()} />}
        <p
          hidden={debugOn}
          className="absolute inset-x-0 top-3 flex items-center justify-center gap-1.5 text-xs text-white/60"
          aria-live="polite"
        >
          <span className={cn("size-1.5 rounded-full", connected ? "bg-emerald-400" : "bg-amber-400")} />
          {connected ? (onPhone ? "Voca glasses" : "Glasses camera") : "Connecting to Voca…"}
        </p>
        {debugOn ? (
          <DebugStrip
            link={link}
            cam={cam}
            video={videoRef.current}
            mic={mic.status}
            micMs={mic.elapsed}
            previews={previews.current}
            sent={dbg}
            session={session}
            onHide={() => setDebugOn(false)}
          />
        ) : (
          <button
            className="absolute top-2 left-2 rounded bg-white/10 px-2 py-1 font-mono text-[10px] text-white/60"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => (e.stopPropagation(), setDebugOn(true))}
          >
            debug
          </button>
        )}
        <button
          aria-pressed={frameOn}
          className="absolute top-2 right-2 rounded bg-white/10 px-2 py-1 font-mono text-[10px] text-white/60"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => (e.stopPropagation(), toggleFrame())}
        >
          frame {frameOn ? "on" : "off"}
        </button>
        {phoneAlone && <LensPrompt session={session} listening={mic.status === "recording"} needsSound={speaker.needsSound} />}
        {detected && phoneAlone ? (
          <p className="absolute inset-x-0 bottom-4 text-center text-base font-medium text-white" aria-live="polite">
            {detected.kind === "nod" ? "Nod: yes" : "Shake: no"}
            {detected.sent === "failed" && ", not sent"}
          </p>
        ) : (
          !lensTapped &&
          cam === "live" &&
          session?.phase !== "confirming" && (
            <p className="absolute inset-x-0 bottom-4 text-center text-sm text-white/80">
              {!onPhone
                ? "This webcam is the glasses camera. Speak and answer on the companion phone."
                : phoneAlone
                  ? "Tap for full screen. Hold the phone sideways at eye level. Point, then hold the screen and speak. Nod or shake to answer."
                  : "Tap for full screen. Hold the phone sideways at eye level. Speak on the companion phone. Nod or shake to answer."}
            </p>
          )
        )}
      </div>
    );

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 p-4 selection:bg-primary/15 lg:p-6">
      {video}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Test bench</h1>
          <p className="text-sm text-muted-foreground">
            Acts as the Voca glasses. Sends frames, speech and nod/shake answers to the local Voca server.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={connected ? "secondary" : "outline"} className="h-7 gap-1.5 px-2.5 text-sm" aria-live="polite">
            <span
              className={cn(
                "size-2 rounded-full transition-colors duration-200",
                connected ? "bg-emerald-500" : link === "reconnecting" ? "bg-amber-500" : "bg-muted-foreground/50",
              )}
            />
            {connected ? "Server connected" : link === "reconnecting" ? "Reconnecting…" : "Connecting…"}
          </Badge>
          <a href="/" target="_blank" rel="noopener" className={buttonVariants({ variant: "outline" })}>
            Open dashboard
            <ExternalLink data-icon="inline-end" />
          </a>
        </div>
      </header>

      <div className="grid flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-3">
          <EarpieceStatus state={session} link={link} />
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" aria-pressed={speakHere} onClick={() => setSpeakHere((v) => !v)}>
              {speakHere ? <Volume2 /> : <VolumeOff />}
              {speakHere ? "Voice plays on this device" : "Play the voice on this device"}
            </Button>
            {speaker.needsSound && (
              <Button size="sm" onClick={() => speaker.enableSound()}>
                Enable sound
              </Button>
            )}
          </div>

          <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-neutral-900">
            <div ref={motionRef} className="size-full will-change-transform">
              <canvas
                ref={displayRef}
                width={SCENE_W}
                height={SCENE_H}
                tabIndex={0}
                aria-label="Glasses camera view. Click to point; arrow keys move the point."
                className="block size-full cursor-crosshair rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:ring-inset"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  aimAt({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
                }}
                onKeyDown={(e) => {
                  const d = e.shiftKey ? 0.05 : 0.01;
                  const k = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
                  if (!k) return;
                  e.preventDefault();
                  const p = point ?? { x: 0.5, y: 0.5 };
                  aimAt({ x: p.x + k[0], y: p.y + k[1] });
                }}
              />
            </div>
            <div
              aria-hidden
              className={cn(
                "pointer-events-none absolute inset-0 bg-white transition-opacity duration-150",
                flash ? "opacity-40" : "opacity-0",
              )}
            />
            {source === "webcam" && cam !== "live" && <CameraOverlay cam={cam} onRetry={() => void startWebcam()} />}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              items={SOURCE_ITEMS}
              value={source}
              onValueChange={(v) => v && selectSource(v as Source)}
            >
              <SelectTrigger aria-label="Camera source" className="min-w-52">
                {source === "webcam" ? <Camera /> : <ScanLine />}
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SOURCE_ITEMS.map((i) => (
                  <SelectItem key={i.value} value={i.value}>
                    {i.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {source === "webcam" && !finger && (
              <Button variant="outline" onClick={() => aimWithFinger()}>
                <Hand />
                Point with finger
              </Button>
            )}
            <Button
              variant="outline"
              aria-pressed={!pointing}
              disabled={!pointing}
              onClick={() => setPointing(false)}
            >
              <PointerOff />
              Not pointing
            </Button>
            <p className="min-w-0 text-sm text-muted-foreground tabular-nums">
              {finger ? (
                <>
                  <Hand className="mr-1 inline size-4 align-[-3px]" aria-hidden />
                  Point at the item with your finger, in view. The AI finds it in the picture. Hold the phone
                  sideways; tap the view to mark a spot instead.
                </>
              ) : marker ? (
                <>
                  <Hand className="mr-1 inline size-4 align-[-3px]" aria-hidden />
                  Pointing at {target ? <span className="font-medium text-foreground">{target.label}</span> : "a spot"} (
                  {marker.x.toFixed(2)}, {marker.y.toFixed(2)})
                </>
              ) : (
                "Not pointing. Click the scene to point."
              )}
            </p>
          </div>
          {/* Phone: the capture button sits right under the camera view. */}
          <Button className="h-14 text-base lg:hidden" onClick={() => capture(true)}>
            <ScanLine className="size-5" />
            Tap temple (capture)
          </Button>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Scenarios</CardTitle>
              <CardDescription>Sets the scene, the pointed item and the speech.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
              {SCENARIOS.map((s) => (
                <Button
                  key={s.id}
                  variant="outline"
                  size="lg"
                  aria-pressed={scenario?.id === s.id}
                  onClick={() => applyScenario(s)}
                  className="justify-between aria-pressed:border-primary aria-pressed:bg-primary/5"
                >
                  {s.label}
                  {s.id === "knee" && <Badge variant="destructive">Urgent</Badge>}
                </Button>
              ))}
            </CardContent>
          </Card>

          <VoicePanel
            speech={speech}
            onSpeech={(t) => {
              setSpeech(t);
              setScenario(null);
            }}
            style={style}
            onStyle={changeStyle}
            canStyle={!!scenario && !mic.recording}
            mic={mic}
          />

          <div className="flex flex-col gap-2">
            <Button className="h-14 text-base max-lg:hidden" onClick={() => capture(true)}>
              <ScanLine className="size-5" />
              Tap temple (capture)
              <Kbd className="ml-1 bg-primary-foreground/15 text-primary-foreground">Space</Kbd>
            </Button>
            <p className="min-h-5 text-xs text-muted-foreground" aria-live="polite">
              {lastSent ?? "Sends the frame, the pointed spot and the speech."}
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Head</CardTitle>
              <CardDescription>
                Plays a nod or shake on the {config.imu.sampleHz} Hz gyro. The glasses detect it and send the answer.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="lg" disabled={!!gesture} onClick={() => playGesture("nod")}>
                  <MoveVertical />
                  {gesture === "nod" ? "Nodding…" : "Nod"}
                  <Kbd>N</Kbd>
                </Button>
                <Button variant="outline" size="lg" disabled={!!gesture} onClick={() => playGesture("shake")}>
                  <MoveHorizontal />
                  {gesture === "shake" ? "Shaking…" : "Shake"}
                  <Kbd>S</Kbd>
                </Button>
              </div>
              <p className="min-h-5 text-xs text-muted-foreground" aria-live="polite">
                {detected ? (
                  <>
                    Detected <span className="font-medium text-foreground">{detected.kind}</span>
                    {detected.sent === "sending"
                      ? ", sending…"
                      : detected.sent === "ok"
                        ? `, sent as ${detected.kind === "nod" ? "yes" : "no"}.`
                        : ", but the server didn't accept it."}
                  </>
                ) : armKey ? (
                  "Listening for a nod or shake."
                ) : (
                  "Answers only count while a sentence is waiting."
                )}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function CameraOverlay({ cam, onRetry }: { cam: CamState; onRetry: () => void }) {
  const msg =
    cam === "starting"
      ? { title: "Starting camera…", body: "Allow camera access if the browser asks." }
      : cam === "denied"
        ? {
            title: "Camera blocked",
            body: "Click the site settings icon left of the address bar, set Camera to Allow, then retry.",
          }
        : cam === "off"
          ? { title: "Camera off", body: "Switched off on the companion phone. Switch it on there." }
          : cam === "insecure"
          ? { title: "Camera needs https", body: "Open the https link that `npm run phone` prints on the laptop, plus /glasses." }
          : { title: "No camera available", body: "Connect a webcam or pick a built-in scene." };
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
      <CameraOff className="size-8 opacity-80" aria-hidden />
      <div>
        <p className="font-semibold">{msg.title}</p>
        <p className="mt-1 max-w-sm text-sm text-white/75">{msg.body}</p>
      </div>
      {cam !== "starting" && (
        <Button variant="secondary" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

const LENS_L = "M130 240 Q440 205 760 240 Q790 470 690 640 Q440 760 220 650 Q100 470 130 240 Z";
const LENS_R = "M1470 240 Q1160 205 840 240 Q810 470 910 640 Q1160 760 1380 650 Q1500 470 1470 240 Z";

/** Mock-up only (toggle: "frame" button): darkens everything outside two lenses, like looking through the glasses. */
function GlassesFrame() {
  // The dark rect reaches far past the viewBox so "meet" scaling leaves no gaps in any orientation.
  const outside = { x: -4000, y: -4000, width: 9600, height: 8900 };
  return (
    <svg
      aria-hidden
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid meet"
      className="pointer-events-none absolute inset-0 size-full"
    >
      <defs>
        <mask id="voca-lenses" maskUnits="userSpaceOnUse" {...outside}>
          <rect {...outside} fill="white" />
          <path d={LENS_L} fill="black" />
          <path d={LENS_R} fill="black" />
        </mask>
      </defs>
      <rect {...outside} fill="black" fillOpacity={0.9} mask="url(#voca-lenses)" />
      <g fill="none" stroke="#1f1f1f" strokeWidth={30} strokeLinejoin="round" strokeLinecap="round">
        <path d={LENS_L} />
        <path d={LENS_R} />
        <path d="M760 285 Q800 250 840 285" />
        <path d="M130 250 L-60 225 M1470 250 L1660 225" />
      </g>
    </svg>
  );
}

/** Phone alone: what the earpiece would say privately, shown on screen in the mock-up (D-026). */
function LensPrompt({ session, listening, needsSound }: { session: SessionState | null; listening: boolean; needsSound: boolean }) {
  const s = session;
  const c = s?.result?.candidates?.[s.index];
  const box = (children: React.ReactNode, tone = "bg-black/70") => (
    <div className="pointer-events-none absolute inset-x-0 bottom-10 flex justify-center px-6" aria-live="polite">
      <div className={cn("max-w-xl rounded-2xl px-5 py-3 text-center text-white shadow-lg backdrop-blur", tone)}>{children}</div>
    </div>
  );
  if (listening) return box(<p className="text-lg font-medium">Listening… let go to send</p>, "bg-red-600/80");
  if (needsSound) return box(<p className="text-base">Tap once to turn on sound</p>);
  if (!s) return null;
  if (s.phase === "analysing" || s.phase === "capturing") return box(<p className="text-lg">Thinking…</p>);
  if (s.phase === "speaking" && s.spoken) return box(<p className="text-lg">🔊 {s.spoken.text}</p>, "bg-emerald-700/80");
  if (s.phase === "error") return box(<p className="text-lg">Sorry, try again. Hold to speak.</p>);
  if (s.phase === "confirming" && s.exhausted) return box(<p className="text-lg">No match. Point again and hold to speak.</p>);
  if (s.phase === "confirming" && c)
    return box(
      <>
        <p className="text-xs tracking-wide text-white/70 uppercase">
          Say this? {s.index + 1} / {s.result?.candidates?.length}
        </p>
        <p className="mt-1 text-2xl leading-snug font-semibold">
          {c.icon} {c.text}
        </p>
        <p className="mt-1 text-sm text-white/80">{s.verdict === "no" ? "Next one…" : "Nod = yes · Shake = no"}</p>
      </>,
    );
  return null;
}

type DebugSend = {
  at: string;
  imageKB: number;
  pointing: "marker" | "finger" | "none";
  audio: { ms: number; kb: number; mime: string } | null;
  text: string | null;
  status: string;
};

/** Developer view (D-029): only what tells you if it's working, in the black band above the lenses. */
function DebugStrip(p: {
  link: ServerLink;
  cam: CamState;
  video: HTMLVideoElement | null;
  mic: string;
  micMs: number;
  previews: { sent: number; failed: number };
  sent: DebugSend | null;
  session: SessionState | null;
  onHide: () => void;
}) {
  const r = p.session?.result;
  const sent = p.sent;
  const bad = "text-amber-300";
  const good = "text-emerald-300";
  // Problems only: a healthy link, camera and mic say nothing.
  const warn = [
    p.link !== "open" && `server ${p.link}`,
    p.cam !== "live" && `camera ${p.cam}`,
    (p.mic === "denied" || p.mic === "unavailable") && `mic ${p.mic}`,
    r?.source === "mock" && "MOCK (no Gemini key)",
    p.session?.error,
  ].filter(Boolean);
  return (
    <div
      className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-4 px-3 py-1.5 font-mono text-[10px] leading-snug text-white/70"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div>
        {sent ? (
          <p>
            <span className={sent.imageKB > 0 ? good : bad}>image {sent.imageKB > 0 ? "✓" : "✗"}</span>{" "}
            <span className={sent.audio || sent.text ? good : bad}>
              {sent.audio ? `audio ✓ ${(sent.audio.ms / 1000).toFixed(1)}s` : sent.text ? "text ✓" : "audio ✗"}
            </span>{" "}
            <span className={sent.status.startsWith("sent") ? "text-white/50" : bad}>{sent.status.startsWith("sent") ? sent.at : sent.status}</span>
          </p>
        ) : (
          <p className="text-white/50">{p.mic === "recording" ? `recording ${(p.micMs / 1000).toFixed(1)}s` : "hold the screen to talk"}</p>
        )}
        {warn.length > 0 && <p className={bad}>{warn.join(" · ")}</p>}
      </div>
      <div className="flex min-w-0 items-start gap-2 text-right">
        {r?.transcript_guess !== undefined && (
          <p className="min-w-0">
            heard <span className="text-white">&quot;{r.transcript_guess}&quot;</span>
            {r.finger_seen !== undefined && <> · finger {r.finger_seen ? "yes" : "no"}</>}
            {r.latencyMs !== undefined && <> · {(r.latencyMs / 1000).toFixed(1)}s</>}
          </p>
        )}
        <button className="shrink-0 rounded bg-white/15 px-1.5 text-white/70" onClick={p.onHide}>
          hide
        </button>
      </div>
    </div>
  );
}
