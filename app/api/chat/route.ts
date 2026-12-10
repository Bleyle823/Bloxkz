import { handleChat } from "@/lib/workspace/actions";
import { fail, ok } from "@/lib/workspace/http";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { threadId?: string; text?: string };
  try {
    return await ok(await handleChat(body.threadId, body.text ?? ""));
  } catch (error) {
    return fail(error);
  }
}
