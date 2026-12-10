import { NextResponse } from "next/server";
import { DESK_PRICE } from "@/lib/arc/constants";
import { formatUsdc, usdcBalance } from "@/lib/arc/tokens";
import { morseReady } from "@/lib/morse/store";
import { readCapAtomic, readIndex } from "@/lib/store/files";
import { agentAddress, sellerAddress } from "@/lib/wallet/local";

export const dynamic = "force-dynamic";

export async function GET() {
  const agent = agentAddress();
  const seller = sellerAddress();
  let agentUsdc: string | null = null;
  let sellerUsdc: string | null = null;
  let balanceError: string | null = null;
  try {
    if (agent) agentUsdc = formatUsdc(await usdcBalance(agent as `0x${string}`));
    if (seller) sellerUsdc = formatUsdc(await usdcBalance(seller as `0x${string}`));
  } catch (error) {
    balanceError = error instanceof Error ? error.message : "Balance read failed.";
  }
  const index = readIndex();
  return NextResponse.json({
    agent,
    seller,
    agentUsdc,
    sellerUsdc,
    balanceError,
    cap: formatUsdc(readCapAtomic()),
    price: formatUsdc(DESK_PRICE),
    morseReady: morseReady(),
    welcome: index.welcome,
    seal: index.seal ? { entryId: index.seal.entryId, blobId: index.seal.blobId } : null,
    latest: index.workflows[0] ?? null,
  });
}
