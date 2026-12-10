import { handleThread } from "@/lib/workspace/actions";
import { fail, ok } from "@/lib/workspace/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { action?: string; threadId?: string; agentId?: string };
  try {
    return await ok(await handleThread(body));
  } catch (error) {
    return fail(error);
  }
}
