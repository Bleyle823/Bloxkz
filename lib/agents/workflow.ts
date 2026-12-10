import { DESK_PRICE, ARC_CAIP2 } from "@/lib/arc/constants";
import { deskReport, settleExact, signExactAuthorization } from "@/lib/arc/x402";
import { parseWorkflow, workflowMatches, type WorkflowBody } from "@/lib/agents/receipt";
import { publishJson, readEntry } from "@/lib/morse/store";
import { readCapAtomic, readIndex, writeIndex } from "@/lib/store/files";

export type RunResult =
  | { status: "needs-approval"; amount: string; cap: string }
  | { status: "cancelled" }
  | {
      status: "done";
      entryId: number;
      blobId: string;
      digest: string;
      arcTx: string;
      body: WorkflowBody;
    };

export async function runWorkflow(approve: boolean): Promise<RunResult> {
  const cap = readCapAtomic();
  if (DESK_PRICE > cap && !approve) {
    return { status: "needs-approval", amount: DESK_PRICE.toString(), cap: cap.toString() };
  }
  const index = readIndex();
  const fromEnv = process.env.MORSE_WELCOME_ENTRY?.trim() ?? "";
  const welcomeId = index.welcome?.entryId ?? (/^\d+$/.test(fromEnv) ? Number(fromEnv) : Number.NaN);
  if (!Number.isInteger(welcomeId)) {
    throw new Error("No welcome memory entry. Run npm run setup:morse.");
  }
  const memory = await readEntry("memory", welcomeId);
  const memoryJson = JSON.parse(memory.text) as { blobId?: string };
  const readBlobId = index.welcome?.blobId || memoryJson.blobId || "";

  const auth = await signExactAuthorization();
  const settled = await settleExact(auth, "https://bloxkz.local/api/desk");
  const report = deskReport(settled.tx);
  const body: WorkflowBody = {
    kind: "workflow",
    read: {
      collection: "memory",
      entryId: welcomeId,
      blobId: readBlobId,
      text: memory.text,
    },
    payment: {
      tx: settled.tx,
      amount: settled.amount,
      from: settled.payer,
      to: settled.payTo,
      network: ARC_CAIP2,
    },
    desk: { note: report.note },
  };
  const published = await publishJson("workflows", `run-${Date.now()}`, body);
  const record = {
    entryId: published.entryId,
    blobId: published.blobId,
    digest: published.digest,
    arcTx: settled.tx,
    readEntryId: welcomeId,
    readBlobId,
  };
  writeIndex({ ...readIndex(), workflows: [record, ...readIndex().workflows] });
  return {
    status: "done",
    entryId: published.entryId,
    blobId: published.blobId,
    digest: published.digest,
    arcTx: settled.tx,
    body,
  };
}

export async function proveWorkflow(entryId: number) {
  const index = readIndex();
  const known = index.workflows.find((item) => item.entryId === entryId);
  const read = await readEntry("workflows", entryId);
  const body = parseWorkflow(read.text);
  const arcTx = known?.arcTx ?? body.payment.tx;
  return {
    entryId,
    blobId: known?.blobId ?? "",
    digest: known?.digest ?? "",
    arcTx,
    matches: workflowMatches(body, arcTx),
    body,
  };
}
