import { handleControl } from "@/lib/workspace/actions";
import { fail, ok } from "@/lib/workspace/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { control?: "user" | "agent"; screen?: string; text?: string };
  try {
    return await ok(await handleControl(body));
  } catch (error) {
    return fail(error);
  }
}
