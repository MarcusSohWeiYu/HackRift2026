import { NextResponse } from "next/server";
import { AUTH_COOKIE, authToken, validLogin } from "@/lib/server/auth";

/** Only same-site paths, so the login form can't be used to bounce people to another site. */
const safeNext = (next: unknown) =>
  typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/";

export async function POST(request: Request) {
  const form = await request.formData();
  const next = safeNext(form.get("next"));
  const password = process.env.VOCA_PASSWORD;
  if (!password) return NextResponse.redirect(new URL(next, request.url), 303);

  const ok = validLogin(String(form.get("username") ?? ""), String(form.get("password") ?? ""), password);
  if (!ok) {
    const back = new URL("/login", request.url);
    back.searchParams.set("next", next);
    back.searchParams.set("error", "1");
    return NextResponse.redirect(back, 303);
  }
  const res = NextResponse.redirect(new URL(next, request.url), 303);
  res.cookies.set(AUTH_COOKIE, authToken(password), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
