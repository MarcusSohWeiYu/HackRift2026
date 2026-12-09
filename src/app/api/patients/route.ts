import { helperTurns } from "@/lib/server/session";
import { readBody, validatePatients } from "@/lib/server/validate";
import { getStore } from "@/lib/store/Store";

// GET /api/patients — the helper page: everyone they look after, who is using Voca now, and recent turns.
export async function GET() {
  return Response.json({ ...(await getStore().getPatients()), turns: helperTurns() });
}

// POST /api/patients — PatientsBody: save a patient (profile + fixes), or switch who is using Voca.
export async function POST(request: Request) {
  const body = await readBody(request, validatePatients);
  if (body instanceof Response) return body;
  if (body.action === "use") {
    if (!(await getStore().usePatient(body.id))) return Response.json({ error: "No patient with that id" }, { status: 404 });
  } else await getStore().savePatient(body.patient);
  return Response.json({ ok: true });
}
