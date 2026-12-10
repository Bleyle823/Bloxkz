import { NextResponse } from "next/server";
import { parseUnits } from "viem";
import { USDC_DECIMALS } from "@/lib/arc/constants";
import { formatUsdc } from "@/lib/arc/tokens";
import { writeCapAtomic } from "@/lib/store/files";

export async function POST(request: Request) {
  let body: { usdc?: string };
  try {
    body = (await request.json()) as { usdc?: string };
  } catch {
    return NextResponse.json({ error: "Send JSON with a usdc amount." }, { status: 400 });
  }
  const raw = body.usdc?.trim() ?? "";
  if (!/^\d+(\.\d{1,6})?$/.test(raw)) {
    return NextResponse.json({ error: "Enter a USDC amount with up to 6 decimals." }, { status: 400 });
  }
  const atomic = parseUnits(raw, USDC_DECIMALS);
  writeCapAtomic(atomic);
  return NextResponse.json({ cap: formatUsdc(atomic) });
}
