export function GET() {
  return new Response(null, {
    status: 303,
    headers: {
      Location: "/checkout/receipt",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "no-store",
    },
  });
}
