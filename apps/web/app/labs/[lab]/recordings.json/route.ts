import { library } from "@/lib/content";
import { recordingsOf } from "@/features/labs/server/scenarios";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return library()
    .labs.filter((lab) => lab.status === "available")
    .map((lab) => ({ lab: lab.id }));
}

/** The recorded runs of a lab. A page asks for them only when no live database can run. */
export async function GET(_request: Request, { params }: { params: Promise<{ lab: string }> }) {
  return Response.json(recordingsOf((await params).lab));
}
