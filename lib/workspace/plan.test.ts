import assert from "node:assert/strict";
import { planIntent, sheetRows } from "./plan";

assert.deepEqual(planIntent("pay the desk"), { kind: "pay" });
assert.equal(planIntent("pay").kind, "pay");
assert.equal(planIntent("I paid the invoice yesterday").kind, "chat");

assert.deepEqual(planIntent("remember the buyer pays net 30"), {
  kind: "remember",
  text: "the buyer pays net 30",
});
assert.deepEqual(planIntent("seal: invoice 14"), { kind: "seal", text: "invoice 14" });

const handoff = planIntent("ask archivist what we kept");
assert.equal(handoff.kind, "handoff");
if (handoff.kind === "handoff") assert.equal(handoff.agentId, "archivist");

const cap = planIntent("what is the cap");
assert.equal(cap.kind, "handoff");
if (cap.kind === "handoff") assert.equal(cap.agentId, "ledger");

assert.equal(planIntent("build a lead list of ada and nova").kind, "sheet");
const rows = sheetRows("build a lead list of ada and nova");
assert.ok(rows.some((row) => row.includes("ada")));
assert.ok(rows.some((row) => row.includes("nova")));
assert.equal(rows.some((row) => /acme|globex|initech/i.test(row)), false);

const opened = planIntent("open https://explorer.testnet.arc.io/tx/0xabc");
assert.equal(opened.kind, "lookup");
if (opened.kind === "lookup") assert.equal(opened.url, "https://explorer.testnet.arc.io/tx/0xabc");

assert.equal(planIntent("hello").kind, "chat");
assert.deepEqual(planIntent("take control"), { kind: "control", control: "user" });

const routine = planIntent("remind me every day to check the receipt");
assert.equal(routine.kind, "routine");
if (routine.kind === "routine") {
  assert.equal(routine.every, "day");
  assert.equal(routine.title, "check the receipt");
}

console.log("plan checks passed");
