import { NextResponse } from "next/server";
import { readChain } from "./chain";
import type { WorkspaceFile } from "./types";

export function fail(error: unknown) {
  const message = error instanceof Error ? error.message : "Request failed.";
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function ok(workspace: WorkspaceFile) {
  const chain = await readChain();
  return NextResponse.json({ workspace, chain });
}
