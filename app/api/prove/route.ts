import { NextResponse } from "next/server";
import { proveWorkflow } from "@/lib/agents/run";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(request: Request) {
  const body = (await request.json()) as { entryId?: number };
  if (!Number.isInteger(body.entryId)) {
    return NextResponse.json({ error: "entryId is required." }, { status: 400 });
  }
  try {
    return NextResponse.json(await proveWorkflow(body.entryId as number));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Read-back failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
