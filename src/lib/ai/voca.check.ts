// Self-check: npx tsx src/lib/ai/voca.check.ts  (fake Voca ASR server on a local port, no Colab needed)
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { transcribeWithVoca } from "./voca";

let reply: { status: number; body: unknown } = { status: 200, body: {} };
let seen: { url?: string; bytes: number; mime?: string; ngrok?: string } = {
  bytes: 0,
};
const server = createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    seen = {
      url: req.url,
      bytes: Buffer.concat(chunks).length,
      mime: req.headers["content-type"],
      ngrok: req.headers["ngrok-skip-browser-warning"] as string,
    };
    res
      .writeHead(reply.status, { "Content-Type": "application/json" })
      .end(JSON.stringify(reply.body));
  });
});
void (async () => {
  await new Promise<void>((r) => server.listen(0, r));
  const port = (server.address() as { port: number }).port;
  const audio = Buffer.from("fake audio bytes").toString("base64");

  // Unset URL: Gemini hears.
  delete process.env.VOCA_ASR_URL;
  assert.equal(await transcribeWithVoca(audio, "audio/wav"), undefined);

  process.env.VOCA_ASR_URL = `http://127.0.0.1:${port}/`;
  reply = {
    status: 200,
    body: {
      text: " can I have water ",
      alternatives: ["can I have a water", "", 3, "can I half water", "extra"],
      model: "r2_general",
      ms: 900,
    },
  };
  const h = await transcribeWithVoca(audio, "audio/wav");
  assert.deepEqual(h, {
    text: "can I have water",
    fluent: false,
    alternatives: ["can I have a water", "can I half water"],
  });
  assert.equal(seen.url, "/transcribe?model_name=r2_general");
  assert.equal(seen.bytes, 16);
  assert.equal(seen.mime, "audio/wav");
  assert.equal(seen.ngrok, "1");

  process.env.VOCA_ASR_MODEL = "r1_personal";
  await transcribeWithVoca(audio, "audio/webm");
  assert.equal(seen.url, "/transcribe?model_name=r1_personal");

  // Empty text, server error, bad JSON shape: fall back.
  reply = { status: 200, body: { text: "", alternatives: [] } };
  assert.equal(await transcribeWithVoca(audio, "audio/wav"), undefined);
  reply = { status: 500, body: { detail: "boom" } };
  assert.equal(await transcribeWithVoca(audio, "audio/wav"), undefined);
  reply = { status: 200, body: ["nope"] };
  assert.equal(await transcribeWithVoca(audio, "audio/wav"), undefined);

  // Server off: fall back.
  server.close();
  process.env.VOCA_ASR_URL = `http://127.0.0.1:${port}`;
  assert.equal(await transcribeWithVoca(audio, "audio/wav"), undefined);

  console.log("voca.check: ok");
})();
