import { NextResponse } from "next/server";
import { deskRequirements, deskReport, settleExact, type SignedAuthorization } from "@/lib/arc/x402";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(
      { x402Version: 2, accepts: [deskRequirements()] },
      { status: 402 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Desk is not configured.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const header = request.headers.get("x-payment");
  if (!header) {
    try {
      return NextResponse.json(
        { x402Version: 2, accepts: [deskRequirements()] },
        { status: 402 },
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Desk is not configured.";
      return NextResponse.json({ error: message }, { status: 503 });
    }
  }
  let auth: SignedAuthorization;
  try {
    auth = JSON.parse(header) as SignedAuthorization;
  } catch {
    return NextResponse.json({ error: "X-Payment must be the signed authorization JSON." }, { status: 400 });
  }
  try {
    const settled = await settleExact(auth, new URL(request.url).toString());
    return NextResponse.json(deskReport(settled.tx));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Payment failed.";
    return NextResponse.json({ error: message }, { status: 402 });
  }
}
