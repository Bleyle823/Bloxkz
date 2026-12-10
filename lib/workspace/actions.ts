import { DESK_PRICE } from "@/lib/arc/constants";
import { formatUsdc } from "@/lib/arc/tokens";
import { runWorkflow } from "@/lib/agents/run";
import { morseReady, publishJson, publishSealNote } from "@/lib/morse/store";
import { readCapAtomic, readIndex, writeIndex } from "@/lib/store/files";
import { locked } from "./lock";
import { phrase } from "./phrase";
import { planIntent, sheetRows, type Plan } from "./plan";
import { nid, readWorkspace, writeWorkspace } from "./store";
import type { Agent, ChatMessage, Every, ScreenId, Thread, WorkspaceFile } from "./types";

const PALETTE = ["#d6ff4a", "#9ad7ff", "#e7c4ff", "#ffd27a", "#ffb4a2", "#9dffb0"];
const SCREENS = new Set<ScreenId>(["browser", "sheet", "terminal", "files"]);

function threadById(ws: WorkspaceFile, id: string) {
  const thread = ws.threads.find((item) => item.id === id);
  if (!thread) throw new Error("That thread is gone.");
  return thread;
}

function primaryThread(ws: WorkspaceFile, agentId: string) {
  return (
    ws.threads.find((item) => item.agentId === agentId && item.primary) ??
    ws.threads.find((item) => item.agentId === agentId)
  );
}

function syncStatus(ws: WorkspaceFile, thread: Thread) {
  thread.updatedAt = Date.now();
  thread.status = ws.approvals.some((item) => item.threadId === thread.id && item.status === "open")
    ? "needs-you"
    : "idle";
}

function pushMessage(thread: Thread, message: Omit<ChatMessage, "id" | "at">): ChatMessage {
  const full: ChatMessage = { ...message, id: nid("msg"), at: Date.now() };
  thread.messages.push(full);
  if (thread.messages.length > 200) thread.messages.splice(0, thread.messages.length - 200);
  return full;
}

function paint(ws: WorkspaceFile, id: ScreenId, heading: string, body: string[], log: string) {
  const screen = ws.computer.screens.find((item) => item.id === id);
  if (!screen) return;
  screen.heading = heading;
  screen.body = body.slice(0, 8);
  screen.updatedAt = Date.now();
  if (ws.computer.control === "agent") ws.computer.focus = id;
  ws.computer.log.unshift({ at: Date.now(), text: log });
  ws.computer.log = ws.computer.log.slice(0, 10);
}

function agentName(ws: WorkspaceFile, id: string) {
  return ws.agents.find((agent) => agent.id === id)?.name ?? id;
}

function asPublished(value: unknown) {
  const record = value as { entryId?: number; blobId?: string; digest?: string };
  if (typeof record.entryId !== "number" || !record.blobId || !record.digest) {
    throw new Error("Morse did not return an entry id.");
  }
  return { entryId: record.entryId, blobId: record.blobId, digest: record.digest };
}

function shownAmount(atomic: string) {
  try {
    return formatUsdc(BigInt(atomic));
  } catch {
    return formatUsdc(DESK_PRICE);
  }
}

export function noteReceipt(ws: WorkspaceFile, latest: { entryId: number; blobId: string; arcTx: string } | null) {
  if (!latest) return false;
  const files = ws.computer.screens.find((item) => item.id === "files");
  if (!files) return false;
  if (files.body.some((line) => line.includes(String(latest.entryId)))) return false;
  files.heading = "Receipts";
  files.body = [`Entry ${latest.entryId}`, latest.blobId, latest.arcTx];
  files.updatedAt = Date.now();
  ws.computer.log.unshift({ at: Date.now(), text: `Receipt ${latest.entryId} is on Walrus.` });
  ws.computer.log = ws.computer.log.slice(0, 10);
  return true;
}

function chatReply(ws: WorkspaceFile, thread: Thread, text: string) {
  const agent = ws.agents.find((item) => item.id === thread.agentId);
  if (thread.agentId === "ledger") {
    return `Cap is ${formatUsdc(readCapAtomic())} USDC. A desk step is ${formatUsdc(DESK_PRICE)} USDC. Say pay the desk when you want it sent.`;
  }
  if (thread.agentId === "archivist") {
    return "Say remember and the sentence you want kept, or seal: and a private note. Memory goes to Walrus through Morse when Morse is configured.";
  }
  if (thread.agentId === "desk") {
    return "Ledger pays me 0.01 USDC on Arc. The Walrus receipt names that transaction.";
  }
  if (thread.agentId !== "kz" && agent) return `I'm ${agent.name}, ${agent.role}. ${agent.brief}`;
  if (/^(hi|hello|hey)\b/i.test(text)) {
    return "I'm Kz. Ledger pays on Arc, Archivist files memory on Walrus, and the desk is who we pay. Four screens are on the right. Watch them, or take control.";
  }
  if (/\b(help|what can you do)\b/i.test(text)) {
    return "Say pay the desk to settle 0.01 USDC and file a Walrus receipt. Remember writes memory. Seal: writes a private note. Open a URL to put it on screen 1. Take control when you want the keyboard.";
  }
  return "I won't spend USDC or write to Walrus unless you ask. Ask Ledger about the cap, Archivist about memory, or tell me to open a URL.";
}

function specialistReply(ws: WorkspaceFile, agentId: string) {
  if (agentId === "ledger") {
    return `The cap is ${formatUsdc(readCapAtomic())} USDC. One desk step is ${formatUsdc(DESK_PRICE)} USDC. I send it when you say pay the desk, and I ask first when the price is over the cap.`;
  }
  if (agentId === "archivist") {
    const latest = ws.memories[0];
    const welcome = readIndex().welcome;
    const kept = latest ? `Latest memory: ${latest.text}` : "Nothing new is stored in this workspace yet.";
    const walrus = welcome ? ` Welcome entry ${welcome.entryId} is already on Walrus.` : "";
    return `${kept}${walrus}`.trim();
  }
  if (agentId === "desk") {
    return "I'm the counterparty. The paid step sends me 0.01 USDC on Arc, and the Morse entry quotes that transaction.";
  }
  const agent = ws.agents.find((item) => item.id === agentId);
  return agent ? `I'm ${agent.name}. ${agent.brief}` : "I'm here.";
}

function openApproval(ws: WorkspaceFile, thread: Thread) {
  if (ws.approvals.some((item) => item.threadId === thread.id && item.status === "open")) return;
  const id = nid("ask");
  const amount = formatUsdc(DESK_PRICE);
  const message = pushMessage(thread, {
    role: "agent",
    agentId: "ledger",
    text: `This payment is ${amount} USDC. The cap is ${formatUsdc(readCapAtomic())} USDC.`,
    approval: { id, amount, status: "open" },
  });
  ws.approvals.unshift({
    id,
    threadId: thread.id,
    messageId: message.id,
    amount,
    reason: "Desk step is over the cap.",
    status: "open",
  });
}

async function finishPayment(ws: WorkspaceFile, thread: Thread, approve: boolean, approvalId?: string) {
  try {
    const result = await runWorkflow(approve);
    if (result.status === "needs-approval") {
      openApproval(ws, thread);
      return;
    }
    if (result.status !== "done") return;
    if (approvalId) {
      const approval = ws.approvals.find((item) => item.id === approvalId);
      if (approval) approval.status = "paid";
      const message = thread.messages.find((item) => item.approval?.id === approvalId);
      if (message?.approval) message.approval = { ...message.approval, status: "paid" };
    }
    const receipt = {
      entryId: result.entryId,
      blobId: result.blobId,
      digest: result.digest,
      arcTx: result.arcTx,
    };
    pushMessage(thread, {
      role: "agent",
      agentId: "ledger",
      text: `Paid ${shownAmount(result.body.payment.amount)} USDC on Arc and filed Morse entry ${result.entryId}.`,
      receipt,
    });
    paint(ws, "browser", "https://explorer.testnet.arc.io", [result.arcTx], "Arc transaction is on screen 1.");
    paint(ws, "terminal", "x402", [`settled ${result.arcTx}`], "Settled the desk step.");
    paint(ws, "files", "Receipts", [`Entry ${result.entryId}`, result.blobId, result.arcTx], `Receipt ${result.entryId} is on Walrus.`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "The payment failed.";
    const moved = /welcome|morse|private key|set arc/i.test(message) ? "" : " Check the desk balances before paying again.";
    pushMessage(thread, {
      role: "agent",
      agentId: "ledger",
      text: `${message}${moved}`,
    });
  }
}

async function remember(ws: WorkspaceFile, thread: Thread, text: string) {
  if (!text) {
    pushMessage(thread, { role: "agent", agentId: "archivist", text: "Write the sentence after remember." });
    return;
  }
  const item = {
    id: nid("mem"),
    text: text.slice(0, 2000),
    at: Date.now(),
    where: "local" as "local" | "walrus",
    entryId: undefined as number | undefined,
    blobId: undefined as string | undefined,
    digest: undefined as string | undefined,
  };
  let note = "Stored on this machine. Morse is not configured, so it is not on Walrus yet.";
  if (morseReady()) {
    try {
      const published = asPublished(
        await publishJson("memory", `memory-${Date.now()}`, { kind: "memory", text: item.text, at: item.at }),
      );
      item.entryId = published.entryId;
      item.blobId = published.blobId;
      item.digest = published.digest;
      item.where = "walrus";
      note = `Morse entry ${published.entryId} is on Walrus.`;
    } catch (error) {
      note = error instanceof Error ? error.message : "Morse did not accept the memory. It stays on this machine.";
    }
  }
  ws.memories.unshift(item);
  ws.memories = ws.memories.slice(0, 100);
  pushMessage(thread, { role: "agent", agentId: "archivist", text: `Kept “${item.text}”. ${note}` });
  paint(ws, "files", "Memory", [item.text.slice(0, 120), note], "Wrote memory.");
}

async function seal(ws: WorkspaceFile, thread: Thread, text: string) {
  if (!text) {
    pushMessage(thread, { role: "agent", agentId: "archivist", text: "Write the note after seal:." });
    return;
  }
  if (!morseReady()) {
    pushMessage(thread, {
      role: "agent",
      agentId: "archivist",
      text: "Seal needs Morse. Run npm run setup:morse, then put the printed ids in .env.local.",
    });
    return;
  }
  try {
    const published = await publishSealNote(text.slice(0, 2000));
    const record = asPublished(published);
    writeIndex({
      ...readIndex(),
      seal: {
        entryId: record.entryId,
        blobId: record.blobId,
        digest: record.digest,
        sealIdHex: published.sealIdHex,
      },
    });
    pushMessage(thread, {
      role: "agent",
      agentId: "archivist",
      text: `Sealed as Morse entry ${record.entryId}. A public read returns ciphertext. Read as team on the Desk to open it.`,
    });
    paint(ws, "files", "Seal", [`Entry ${record.entryId}`, "Ciphertext for a stranger."], "Sealed a note.");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Seal failed.";
    pushMessage(thread, { role: "agent", agentId: "archivist", text: message });
  }
}

async function applyPlan(ws: WorkspaceFile, thread: Thread, plan: Plan, allowSpend: boolean) {
  const speaker = thread.agentId;
  const leadIn = (agentId: string) => {
    if (agentId === speaker) return;
    pushMessage(thread, { role: "agent", agentId: speaker, text: `${agentName(ws, agentId)}, that's yours.` });
  };

  if (plan.kind === "control") {
    ws.computer.control = plan.control;
    pushMessage(thread, {
      role: "agent",
      agentId: speaker,
      text: plan.control === "user"
        ? "You have the computer. Type on the focused screen, then hand it back."
        : "I'm watching the screens again.",
    });
  } else if (plan.kind === "routine") {
    if (ws.routines.length >= 50) throw new Error("Fifty routines is the limit.");
    ws.routines.unshift({
      id: nid("routine"),
      agentId: speaker,
      title: plan.title.slice(0, 120),
      every: plan.every,
      enabled: true,
      lastRunAt: null,
    });
    pushMessage(thread, {
      role: "agent",
      agentId: speaker,
      text: `Saved a ${plan.every} routine: ${plan.title}. It will not spend USDC on its own.`,
    });
  } else if (plan.kind === "pay") {
    leadIn("ledger");
    if (!allowSpend) {
      pushMessage(thread, {
        role: "agent",
        agentId: "ledger",
        text: `This routine would pay ${formatUsdc(DESK_PRICE)} USDC. Say pay the desk in the chat so you can approve it.`,
      });
    } else if (DESK_PRICE > readCapAtomic()) {
      openApproval(ws, thread);
    } else {
      await finishPayment(ws, thread, false);
    }
  } else if (plan.kind === "remember") {
    leadIn("archivist");
    await remember(ws, thread, plan.text);
  } else if (plan.kind === "seal") {
    leadIn("archivist");
    await seal(ws, thread, plan.text);
  } else if (plan.kind === "handoff") {
    leadIn(plan.agentId);
    pushMessage(thread, { role: "agent", agentId: plan.agentId, text: specialistReply(ws, plan.agentId) });
  } else if (plan.kind === "sheet") {
    const rows = sheetRows(plan.title);
    paint(ws, "sheet", "Sheet", rows, "Filled the sheet.");
    pushMessage(thread, {
      role: "agent",
      agentId: speaker,
      text: "The rows are on screen 2. A name shows up only if you wrote it.",
    });
  } else if (plan.kind === "lookup") {
    if (!plan.url) {
      pushMessage(thread, { role: "agent", agentId: speaker, text: "Send an https URL and I'll put it on screen 1." });
    } else {
      paint(ws, "browser", plan.url, [plan.url, "This screen shows the address. It does not embed the page."], `Opened ${plan.url}`);
      pushMessage(thread, { role: "agent", agentId: speaker, text: `Screen 1 is on ${plan.url}.` });
    }
  } else if (plan.kind === "computer") {
    paint(ws, "terminal", "bloxkz", [plan.note.slice(0, 180)], "Updated the terminal.");
    pushMessage(thread, { role: "agent", agentId: speaker, text: "That's on the terminal, screen 3." });
  } else if (!allowSpend) {
    paint(ws, "terminal", "routine", [plan.text.slice(0, 180)], "Ran a routine.");
    pushMessage(thread, {
      role: "agent",
      agentId: speaker,
      text: `Ran “${plan.text.slice(0, 120)}”. Nothing was sent on Arc.`,
    });
  } else {
    const fallback = chatReply(ws, thread, plan.text);
    const text = speaker === "kz" ? await phrase(fallback, plan.text) : fallback;
    pushMessage(thread, { role: "agent", agentId: speaker, text });
  }
  syncStatus(ws, thread);
  ws.activeThreadId = thread.id;
}

async function runPlan(ws: WorkspaceFile, thread: Thread, plan: Plan, allowSpend: boolean) {
  try {
    await applyPlan(ws, thread, plan, allowSpend);
  } catch (error) {
    pushMessage(thread, {
      role: "agent",
      agentId: thread.agentId,
      text: error instanceof Error ? error.message : "That step failed.",
    });
    syncStatus(ws, thread);
    ws.activeThreadId = thread.id;
  }
}

export function handleChat(threadId: string | undefined, text: string) {
  return locked(async () => {
    const ws = readWorkspace();
    const clean = text.trim();
    if (!clean) throw new Error("Write a message first.");
    if (clean.length > 4000) throw new Error("That message is too long.");
    const thread = threadById(ws, threadId || ws.activeThreadId);
    pushMessage(thread, { role: "user", text: clean });
    const userCount = thread.messages.filter((item) => item.role === "user").length;
    if (!thread.primary && userCount === 1) thread.title = clean.slice(0, 42);
    ws.activeThreadId = thread.id;
    writeWorkspace(ws);
    await runPlan(ws, thread, planIntent(clean, ws.agents.map((agent) => agent.id)), true);
    writeWorkspace(ws);
    return ws;
  });
}

export function handleApproval(id: string, approve: boolean) {
  return locked(async () => {
    const ws = readWorkspace();
    const approval = ws.approvals.find((item) => item.id === id);
    if (!approval || approval.status !== "open") throw new Error("That approval is already settled.");
    const thread = threadById(ws, approval.threadId);
    if (!approve) {
      approval.status = "declined";
      const message = thread.messages.find((item) => item.id === approval.messageId);
      if (message?.approval) message.approval = { ...message.approval, status: "declined" };
      pushMessage(thread, { role: "agent", agentId: "ledger", text: "Left the USDC where it is." });
      syncStatus(ws, thread);
      writeWorkspace(ws);
      return ws;
    }
    await finishPayment(ws, thread, true, approval.id);
    syncStatus(ws, thread);
    writeWorkspace(ws);
    return ws;
  });
}

export function handleControl(body: { control?: "user" | "agent"; screen?: string; text?: string }) {
  return locked(async () => {
    const ws = readWorkspace();
    if (body.screen && SCREENS.has(body.screen as ScreenId)) ws.computer.focus = body.screen as ScreenId;
    if (body.control === "user" || body.control === "agent") ws.computer.control = body.control;
    const text = body.text?.trim();
    if (text) {
      const screen = ws.computer.screens.find((item) => item.id === ws.computer.focus);
      if (screen) {
        screen.body = [...screen.body, text.slice(0, 500)].slice(-8);
        screen.updatedAt = Date.now();
        ws.computer.log.unshift({ at: Date.now(), text: `You typed on ${screen.label}.` });
        ws.computer.log = ws.computer.log.slice(0, 10);
      }
    }
    writeWorkspace(ws);
    return ws;
  });
}

export function handleRoutine(body: {
  action?: string;
  title?: string;
  every?: Every;
  agentId?: string;
  id?: string;
}) {
  return locked(async () => {
    const ws = readWorkspace();
    if (body.action === "create") {
      const title = body.title?.trim() ?? "";
      if (!title) throw new Error("Name the routine.");
      if (ws.routines.length >= 50) throw new Error("Fifty routines is the limit.");
      const every: Every = body.every === "hour" || body.every === "week" ? body.every : "day";
      const agentId = ws.agents.some((agent) => agent.id === body.agentId) ? body.agentId! : "kz";
      ws.routines.unshift({
        id: nid("routine"),
        agentId,
        title: title.slice(0, 120),
        every,
        enabled: true,
        lastRunAt: null,
      });
      writeWorkspace(ws);
      return ws;
    }
    const routine = ws.routines.find((item) => item.id === body.id);
    if (!routine) throw new Error("That routine is gone.");
    if (body.action === "toggle") {
      routine.enabled = !routine.enabled;
      writeWorkspace(ws);
      return ws;
    }
    routine.lastRunAt = Date.now();
    const thread = primaryThread(ws, routine.agentId) ?? threadById(ws, ws.activeThreadId);
    pushMessage(thread, { role: "user", text: `Run routine: ${routine.title}` });
    ws.activeThreadId = thread.id;
    await runPlan(ws, thread, planIntent(routine.title, ws.agents.map((agent) => agent.id)), false);
    writeWorkspace(ws);
    return ws;
  });
}

export function handleAgent(body: { name?: string; role?: string; brief?: string }) {
  return locked(async () => {
    const ws = readWorkspace();
    const name = body.name?.trim() ?? "";
    const role = body.role?.trim() ?? "";
    if (!name || !role) throw new Error("An agent needs a name and a role.");
    if (ws.agents.length >= 12) throw new Error("Twelve agents is the limit.");
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24);
    if (!id || ws.agents.some((agent) => agent.id === id)) throw new Error("Choose a different name.");
    const agent: Agent = {
      id,
      name: name.slice(0, 40),
      role: role.slice(0, 60),
      brief: (body.brief?.trim() || role).slice(0, 200),
      color: PALETTE[ws.agents.length % PALETTE.length],
    };
    const now = Date.now();
    ws.agents.push(agent);
    const thread: Thread = {
      id: nid("thread"),
      agentId: id,
      title: agent.name,
      primary: true,
      status: "idle",
      messages: [{ id: nid("msg"), role: "agent", agentId: id, text: `I'm ${agent.name}. ${agent.brief}`, at: now }],
      createdAt: now,
      updatedAt: now,
    };
    ws.threads.push(thread);
    ws.activeThreadId = thread.id;
    writeWorkspace(ws);
    return ws;
  });
}

export function handleThread(body: { action?: string; threadId?: string; agentId?: string }) {
  return locked(async () => {
    const ws = readWorkspace();
    if (body.action === "open") {
      threadById(ws, body.threadId ?? "");
      ws.activeThreadId = body.threadId!;
      writeWorkspace(ws);
      return ws;
    }
    const agent = ws.agents.find((item) => item.id === body.agentId);
    if (!agent) throw new Error("Pick an agent for the thread.");
    const now = Date.now();
    const thread: Thread = {
      id: nid("thread"),
      agentId: agent.id,
      title: "New thread",
      primary: false,
      status: "idle",
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
    ws.threads.push(thread);
    ws.activeThreadId = thread.id;
    writeWorkspace(ws);
    return ws;
  });
}

export function handleMemory(text: string) {
  return locked(async () => {
    const ws = readWorkspace();
    const clean = text.trim();
    if (!clean) throw new Error("Write what to remember.");
    const thread = primaryThread(ws, "archivist") ?? threadById(ws, ws.activeThreadId);
    pushMessage(thread, { role: "user", text: `Remember ${clean.slice(0, 2000)}` });
    await remember(ws, thread, clean.slice(0, 2000));
    syncStatus(ws, thread);
    ws.activeThreadId = thread.id;
    writeWorkspace(ws);
    return ws;
  });
}

export function handleProfile(name: string) {
  return locked(async () => {
    const ws = readWorkspace();
    const clean = name.trim();
    if (!clean) throw new Error("Write your name.");
    ws.you.name = clean.slice(0, 40);
    writeWorkspace(ws);
    return ws;
  });
}
