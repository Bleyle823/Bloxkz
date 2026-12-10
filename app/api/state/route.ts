import { NextResponse } from "next/server";
import { readChain } from "@/lib/workspace/chain";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await readChain());
}
