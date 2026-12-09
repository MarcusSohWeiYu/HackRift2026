// The glasses camera as a standalone device (D-051): no browser page. A webcam stands in for the camera on
// the glasses and talks to the server exactly as the wireless board (XIAO ESP32S3 Sense) will:
//   - a few small JPEGs a second → POST /api/frame { kind: "preview" }   (glasses count as connected)
//   - "capture-request" on GET /api/stream?role=glasses → POST /api/frame { kind: "capture" } with a fresh JPEG
//   - 20 tiny grey frames a second → POST /api/motion; the server spots a nod (Yes) or shake (No) (D-052)
//   - "Camera off" on the companion → the camera is closed (light off) until switched on again
// The companion phone does the mic and the voice; its Yes/No buttons always work too.
//
//   npm run glasses                          # localhost:3000, first camera
//   CAMERA="UGREEN Camera" npm run glasses   # pick a camera by name (list: npm run glasses -- --list)
//   VOCA_URL=https://….onrender.com VOCA_PASSWORD=… npm run glasses
//   NODS=0 npm run glasses                   # webcam standing still on a desk: people walking past could read as a shake
import { spawn, spawnSync } from "node:child_process";

const URL_ = (process.env.VOCA_URL || "http://localhost:3000").replace(/\/$/, "");
const CAMERA = process.env.CAMERA || "0";
const PREVIEW_FPS = 15; // smooth Live view: this runs on the laptop next to the server (phones send config.previewFps over Wi-Fi)
const LONG_EDGE = 768; // matches config.frameMaxPx
/** Head tracking frames: size and rate the server's nod check needs (15 fps is the least that passes its check). */
const MOTION_W = 96, MOTION_H = 54, MOTION_FPS = 20;
const NODS = process.env.NODS !== "0";
const DEVICE = { id: "glasses-cam", name: "Glasses camera", simulated: false };
const auth = process.env.VOCA_PASSWORD ? { authorization: `Basic ${Buffer.from(`voca:${process.env.VOCA_PASSWORD}`).toString("base64")}` } : {};

if (process.argv.includes("--list")) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-f", "avfoundation", "-list_devices", "true", "-i", ""], { encoding: "utf8" });
  console.log(r.stderr.split("\n").filter((l) => /\] \[\d+\]|video devices|audio devices/.test(l)).join("\n"));
  process.exit(0);
}

let latest = null; // newest JPEG (Buffer)
let ffmpeg = null;
let cameraOff = false;

function startCamera() {
  if (ffmpeg) return;
  // Raw camera → JPEG stream on stdout at the preview rate, long edge LONG_EDGE.
  ffmpeg = spawn(
    "ffmpeg",
    ["-hide_banner", "-loglevel", "error", "-f", "avfoundation", "-pixel_format", "nv12", "-framerate", "30", "-i", `${CAMERA}:none`,
     "-filter_complex", `[0:v]split[a][b];[a]fps=${PREVIEW_FPS},scale='if(gt(iw,ih),${LONG_EDGE},-2)':'if(gt(iw,ih),-2,${LONG_EDGE})'[jpg];[b]fps=${MOTION_FPS},scale=${MOTION_W}:${MOTION_H},format=gray[gray]`,
     "-map", "[jpg]", "-q:v", "5", "-f", "image2pipe", "-c:v", "mjpeg", "pipe:1",
     "-map", "[gray]", "-f", "rawvideo", "pipe:3"],
    { stdio: ["ignore", "pipe", "inherit", "pipe"] },
  );
  // Grey frames on fd 3, fixed size; time them by the camera's frame count so upload jitter doesn't look like motion.
  let gbuf = Buffer.alloc(0);
  let n = 0;
  const t0 = Date.now();
  ffmpeg.stdio[3].on("data", (chunk) => {
    gbuf = Buffer.concat([gbuf, chunk]);
    for (const size = MOTION_W * MOTION_H; gbuf.length >= size; gbuf = gbuf.subarray(size))
      onGray(Math.round(t0 + (n++ * 1000) / MOTION_FPS), Buffer.from(gbuf.subarray(0, size)));
  });
  let buf = Buffer.alloc(0);
  ffmpeg.stdout.on("data", (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    // Split on JPEG end markers (FFD9); each piece starts with FFD8.
    for (let end; (end = buf.indexOf(Buffer.from([0xff, 0xd9]))) !== -1; ) {
      const jpeg = buf.subarray(0, end + 2);
      buf = buf.subarray(end + 2);
      if (jpeg[0] === 0xff && jpeg[1] === 0xd8) onFrame(Buffer.from(jpeg));
    }
  });
  const me = ffmpeg;
  ffmpeg.on("exit", (code) => {
    if (ffmpeg !== me) return;
    ffmpeg = null;
    latest = null;
    if (!cameraOff) {
      console.log(`camera stopped (code ${code}); retrying in 2 s`);
      setTimeout(startCamera, 2000);
    }
  });
  console.log(`camera on (${CAMERA})${NODS ? "; nod = Yes, shake = No" : "; nods off"}`);
}

function stopCamera() {
  const p = ffmpeg;
  ffmpeg = null;
  latest = null;
  p?.kill();
  console.log("camera off (switched off on the companion)");
}

const post = (body) =>
  fetch(`${URL_}/api/frame`, { method: "POST", headers: { "content-type": "application/json", ...auth }, body: JSON.stringify({ ...body, device: DEVICE }) });

let sending = false;
async function onFrame(jpeg) {
  latest = jpeg;
  if (sending || cameraOff) return; // drop frames while the last one is still uploading
  sending = true;
  try {
    const r = await post({ kind: "preview", image: jpeg.toString("base64"), pointing: true });
    if (!r.ok) console.log(`preview: HTTP ${r.status}`);
  } catch (e) {
    console.log(`preview: ${e.cause?.code ?? e.message} (is the server running at ${URL_}?)`);
  } finally {
    sending = false;
  }
}

let grays = [];
let sendingGray = false;
async function onGray(t, gray) {
  grays.push({ t, gray: gray.toString("base64") });
  if (!NODS) return void grays.pop();
  if (sendingGray || cameraOff) return; // the next upload takes everything queued meanwhile
  sendingGray = true;
  try {
    while (grays.length) {
      const frames = grays.splice(0, 40);
      const r = await fetch(`${URL_}/api/motion`, { method: "POST", headers: { "content-type": "application/json", ...auth }, body: JSON.stringify({ w: MOTION_W, h: MOTION_H, frames }) });
      const { gesture } = r.ok ? await r.json() : {};
      if (gesture) console.log(`${gesture === "nod" ? "nod → Yes" : "shake → No"}`);
    }
  } catch {
    grays = []; // server down: the preview loop already says so
  } finally {
    sendingGray = false;
  }
}

async function capture() {
  if (!latest) return console.log("capture asked, but no camera frame yet");
  // pointing true: a finger may be in the picture; Gemini decides whether it sees one (finger_seen).
  const r = await post({ kind: "capture", image: latest.toString("base64"), pointing: true }).catch((e) => ({ status: e.message }));
  console.log(`capture sent → ${r.status}`);
}

// Listen for the server's commands and state (camera on/off) over SSE, reconnecting when it drops.
async function listen() {
  for (;;) {
    try {
      const res = await fetch(`${URL_}/api/stream?role=glasses`, { headers: auth });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      console.log(`connected to ${URL_}`);
      const dec = new TextDecoder();
      let text = "";
      for await (const chunk of res.body) {
        text += dec.decode(chunk, { stream: true });
        let i;
        while ((i = text.indexOf("\n\n")) !== -1) {
          const msg = text.slice(0, i);
          text = text.slice(i + 2);
          const event = /^event: (.*)$/m.exec(msg)?.[1];
          const data = /^data: (.*)$/m.exec(msg)?.[1];
          if (!event || !data) continue;
          if (event === "command" && JSON.parse(data).type === "capture-request") void capture();
          if (event === "state") {
            const off = !!JSON.parse(data).glasses?.cameraOff;
            if (off !== cameraOff) { cameraOff = off; if (off) stopCamera(); else startCamera(); }
          }
        }
      }
    } catch (e) {
      console.log(`stream: ${e.cause?.code ?? e.message}; retrying in 2 s`);
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
}

process.on("SIGINT", () => (ffmpeg?.kill(), process.exit(0)));
startCamera();
void listen();
