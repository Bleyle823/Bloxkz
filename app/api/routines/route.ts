import { handleRoutine } from "@/lib/workspace/actions";
import { fail, ok } from "@/lib/workspace/http";
import type { Every } from "@/lib/workspace/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    title?: string;
    every?: Every;
    agentId?: string;
    id?: string;
  };
  try {
    return await ok(await handleRoutine(body));
  } catch (error) {
    return fail(error);
  }
}
