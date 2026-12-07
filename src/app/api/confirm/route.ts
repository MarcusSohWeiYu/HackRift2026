import { confirm } from "@/lib/server/session";
import { readBody, validateConfirm } from "@/lib/server/validate";

// POST /api/confirm — nod (Yes) or shake (No), from the glasses or the dashboard buttons.
// { accepted: false } when no candidate is waiting for an answer.
export async function POST(request: Request) {
  const body = await readBody(request, validateConfirm);
  if (body instanceof Response) return body;
  return Response.json({ accepted: await confirm(body.gesture) });
}
