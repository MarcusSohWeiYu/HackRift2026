import type { NextRequest } from "next/server";
import { config } from "@/config";
import { getStore } from "@/lib/store/Store";
import type { HistoryEntry } from "@/lib/types";

const isInt = (n: unknown, min: number, max: number): n is number =>
  Number.isInteger(n) && (n as number) >= min && (n as number) <= max;

export async function GET(request: NextRequest) {
  const n = Number(request.nextUrl.searchParams.get("limit") ?? config.interpret.historyLimit);
  const limit = isInt(n, 1, 500) ? n : config.interpret.historyLimit;
  return Response.json(await getStore().getHistory(limit));
}

export async function POST(request: Request) {
  const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (
    !b ||
    typeof b.text !== "string" ||
    !b.text.trim() ||
    b.text.length > 500 ||
    (b.language !== "en" && b.language !== "zh") ||
    (b.urgency !== "none" && b.urgency !== "discomfort" && b.urgency !== "help") ||
    !isInt(b.candidateRank, 0, 10) ||
    !isInt(b.attempts, 0, 100)
  )
    return Response.json(
      { error: "Expected { text (≤500 chars), language: en|zh, urgency: none|discomfort|help, candidateRank, attempts }" },
      { status: 400 },
    );

  const entry: HistoryEntry = {
    text: b.text.trim(),
    language: b.language,
    urgency: b.urgency,
    candidateRank: b.candidateRank,
    attempts: b.attempts,
    createdAt: new Date().toISOString(),
  };
  await getStore().appendHistory(entry);
  return Response.json(entry, { status: 201 });
}
