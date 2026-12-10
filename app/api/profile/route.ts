import { handleProfile } from "@/lib/workspace/actions";
import { fail, ok } from "@/lib/workspace/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { name?: string };
  try {
    return await ok(await handleProfile(body.name ?? ""));
  } catch (error) {
    return fail(error);
  }
}
