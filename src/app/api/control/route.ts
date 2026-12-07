import { control } from "@/lib/server/session";
import { readBody, validateControl } from "@/lib/server/validate";

// POST /api/control — dashboard actions (ControlBody). { accepted: false } when it did nothing in this phase.
export async function POST(request: Request) {
  const body = await readBody(request, validateControl);
  if (body instanceof Response) return body;
  return Response.json({ accepted: control(body) });
}
