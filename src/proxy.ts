import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, authToken, safeEqual } from "@/lib/server/auth";

// Hosted on a public URL (D-031): with VOCA_PASSWORD set, every page and API needs a login, so strangers
// can't spend the Gemini key. Browsers get the /login page (it shows the judge account, D-065) and a cookie,
// which fetch, EventSource and audio send by themselves. Scripts (npm run glasses) still use Basic auth.
// Unset (localhost) = open, as before.
// shortcut: one shared password plus a public judge account; upgrade to real accounts if Voca ever has more than the team.
export function proxy(request: NextRequest) {
  const password = process.env.VOCA_PASSWORD;
  if (!password) return NextResponse.next();
  const { pathname, search } = request.nextUrl;
  if (pathname === "/login" || pathname === "/api/login") return NextResponse.next();

  const cookie = request.cookies.get(AUTH_COOKIE)?.value ?? "";
  if (safeEqual(cookie, authToken(password))) return NextResponse.next();

  const [scheme, encoded] = (request.headers.get("authorization") ?? "").split(" ");
  if (scheme === "Basic" && encoded) {
    const given = atob(encoded).split(":").slice(1).join(":");
    if (safeEqual(given, password)) return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) return new NextResponse("Login required", { status: 401 });
  const login = new URL("/login", request.url);
  login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
