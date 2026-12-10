import { createHash } from "node:crypto";
import { JUDGE_ACCOUNT } from "@/config";

// Password gate for the hosted site (D-031, D-065). The /login page sets a cookie holding a hash of
// VOCA_PASSWORD, so the password itself never sits in the browser and changing it logs everyone out.
export const AUTH_COOKIE = "voca_auth";

export const authToken = (password: string) => createHash("sha256").update(`voca:${password}`).digest("hex");

/** Team password with any username, or the judge account shown on /login. */
export function validLogin(username: string, password: string, sitePassword: string) {
  if (safeEqual(password, sitePassword)) return true;
  return username === JUDGE_ACCOUNT.username && safeEqual(password, JUDGE_ACCOUNT.password);
}

/** Constant-time compare, so the password can't be guessed from response timing. */
export function safeEqual(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}
