import { searchStorefront } from "@/lib/storefront-search";

export async function GET(request: Request) {
  const term = new URL(request.url).searchParams.get("q") ?? "";
  return Response.json((await searchStorefront(term)).slice(0, 8), {
    headers: { "Cache-Control": "no-store" },
  });
}
