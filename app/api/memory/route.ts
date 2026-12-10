import { handleMemory } from "@/lib/workspace/actions";
import { fail, ok } from "@/lib/workspace/http";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { text?: string };
  try {
    return await ok(await handleMemory(body.text ?? ""));
  } catch (error) {
    return fail(error);
  }
}
