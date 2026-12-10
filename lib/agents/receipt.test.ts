import assert from "node:assert/strict";
import { parseWorkflow, workflowMatches, type WorkflowBody } from "./receipt";

const body: WorkflowBody = {
  kind: "workflow",
  read: { collection: "memory", entryId: 0, blobId: "abc", text: "hello" },
  payment: {
    tx: "0xabc",
    amount: "10000",
    from: "0x1",
    to: "0x2",
    network: "eip155:5042002",
  },
  desk: { note: "Paid desk note for this run." },
};

assert.equal(workflowMatches(body, "0xABC"), true);
assert.equal(workflowMatches(parseWorkflow(JSON.stringify(body)), "0xabc"), true);
assert.throws(() => parseWorkflow("{}"));
console.log("receipt checks passed");
