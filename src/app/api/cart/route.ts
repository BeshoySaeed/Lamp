import { z } from "zod";
import { CartPriceChangedError, cartSummary, updateCart } from "@/lib/commerce";
import { cartLine } from "@/lib/schema";
export const dynamic = "force-dynamic";
export async function GET() {
  return Response.json(await cartSummary(), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function POST(request: Request) {
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    !request.headers.get("content-type")?.startsWith("application/json")
  )
    return Response.json({ error: "Invalid request." }, { status: 403 });
  const input = z
    .object({
      line: cartLine,
      operation: z.enum(["add", "set", "remove"]),
      expectedUnit: z.number().int().positive().optional(),
    })
    .safeParse(await request.json().catch(() => null));
  if (!input.success)
    return Response.json(
      { error: "Check the selected parts and quantity." },
      { status: 400 },
    );
  try {
    await updateCart(
      input.data.line,
      input.data.operation,
      input.data.expectedUnit,
    );
    return GET();
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof z.ZodError
            ? "Your bag is at its quantity limit."
            : error instanceof CartPriceChangedError ||
                (error instanceof Error && /unavailable/.test(error.message))
              ? error.message
              : "Your bag could not be updated.",
      },
      { status: 409 },
    );
  }
}
