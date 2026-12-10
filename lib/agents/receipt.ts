export type WorkflowBody = {
  kind: "workflow";
  read: { collection: "memory"; entryId: number; blobId: string; text: string };
  payment: { tx: string; amount: string; from: string; to: string; network: string };
  desk: { note: string };
};

export function workflowMatches(body: WorkflowBody, arcTx: string) {
  return body.kind === "workflow" && body.payment.tx.toLowerCase() === arcTx.toLowerCase();
}

export function parseWorkflow(text: string): WorkflowBody {
  const body = JSON.parse(text) as WorkflowBody;
  if (body.kind !== "workflow" || !body.payment?.tx) {
    throw new Error("That entry is not a Bloxkz workflow receipt.");
  }
  return body;
}
