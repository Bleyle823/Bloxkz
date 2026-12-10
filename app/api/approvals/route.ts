import { handleApproval } from "@/lib/workspace/actions";
import { fail, ok } from "@/lib/workspace/http";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { id?: string; approve?: boolean };
  try {
    if (!body.id) return fail(new Error("Missing approval."));
    return await ok(await handleApproval(body.id, body.approve === true));
  } catch (error) {
    return fail(error);
  }
}
