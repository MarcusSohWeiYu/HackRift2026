import { getStore } from "@/lib/store/Store";

export async function GET() {
  return Response.json(await getStore().getProfile());
}
