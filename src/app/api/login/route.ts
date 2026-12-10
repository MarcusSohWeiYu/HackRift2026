import { NextResponse } from "next/server";
import { AUTH_COOKIE, authToken, validLogin } from "@/lib/server/auth";

/**
 * Redirect by path only. Behind Render's proxy request.url is the internal http://localhost:10000,
 * so an absolute URL built from it sent judges to localhost after signing in.
 */
const goTo = (path: string) => new NextResponse(null, { status: 303, headers: { Location: path } });

export async function POST(request: Request) {
  const form = await request.formData();
  const password = process.env.VOCA_PASSWORD;
  // Everyone lands on the dashboard after signing in (judges start there).
  if (!password) return goTo("/");

  const ok = validLogin(String(form.get("username") ?? ""), String(form.get("password") ?? ""), password);
  if (!ok) return goTo("/login?error=1");
  const res = goTo("/");
  res.cookies.set(AUTH_COOKIE, authToken(password), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
