import { handleGetPerson } from "@/lib/api/people";

export async function GET(request: Request, { params }: RouteContext<"/api/people/[id]">) {
  const { id } = await params;
  return handleGetPerson(request, id);
}
