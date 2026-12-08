import { NextResponse, type NextRequest } from "next/server";

// Hosted on a public URL (D-031): with VOCA_PASSWORD set, every page and API needs it, so strangers
// can't spend the Gemini key. Browsers remember Basic auth per site, so fetch, EventSource and audio
// all send it after the first prompt. Unset (localhost) = open, as before.
// shortcut: one shared password, no users; upgrade to real accounts if Voca ever has more than the team.
export function proxy(request: NextRequest) {
  const password = process.env.VOCA_PASSWORD;
  if (!password) return NextResponse.next();
  const header = request.headers.get("authorization") ?? "";
  const [scheme, encoded] = header.split(" ");
  if (scheme === "Basic" && encoded) {
    const given = atob(encoded).split(":").slice(1).join(":");
    if (safeEqual(given, password)) return NextResponse.next();
  }
  return new NextResponse("Password required", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Voca"' } });
}

/** Constant-time compare, so the password can't be guessed from response timing. */
function safeEqual(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
