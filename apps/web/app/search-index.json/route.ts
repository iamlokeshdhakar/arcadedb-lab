import { searchEntries } from "@/features/search/index-data";

export const dynamic = "force-static";

/** Loaded once, when a reader opens the search. */
export function GET() {
  return Response.json(searchEntries());
}
