import { NextResponse } from "next/server";
import { runWorkflow } from "@/lib/agents/run";
import { locked } from "@/lib/workspace/lock";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { approve?: boolean };
  try {
    const result = await locked(() => runWorkflow(body.approve === true));
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The run failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
