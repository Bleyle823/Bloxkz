import { handleAgent } from "@/lib/workspace/actions";
import { fail, ok } from "@/lib/workspace/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { name?: string; role?: string; brief?: string };
  try {
    return await ok(await handleAgent(body));
  } catch (error) {
    return fail(error);
  }
}
