import { NextResponse } from "next/server";
import { noteReceipt } from "@/lib/workspace/actions";
import { readChain } from "@/lib/workspace/chain";
import { locked } from "@/lib/workspace/lock";
import { readWorkspace, writeWorkspace } from "@/lib/workspace/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const chain = await readChain();
    const workspace = await locked(async () => {
      const current = readWorkspace();
      if (noteReceipt(current, chain.latest)) writeWorkspace(current);
      return current;
    });
    return NextResponse.json({ workspace, chain });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not open the workspace.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
