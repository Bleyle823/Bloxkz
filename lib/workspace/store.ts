import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Agent, Computer, ScreenId, Thread, WorkspaceFile } from "./types";

const SCREEN_IDS: ScreenId[] = ["browser", "sheet", "terminal", "files"];

function path() {
  const dir = join(process.cwd(), "data");
  mkdirSync(dir, { recursive: true });
  return join(dir, "workspace.json");
}

export function nid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function screen(id: ScreenId, label: string, heading: string, body: string[]): Computer["screens"][number] {
  return { id, label, heading, body, updatedAt: 0 };
}

function message(agentId: string, text: string) {
  return { id: `msg-${agentId}-welcome`, role: "agent" as const, agentId, text, at: 0 };
}

const TEAM: Agent[] = [
  { id: "kz", name: "Kz", role: "Lead", brief: "Runs the team and the computer.", color: "#d6ff4a" },
  {
    id: "ledger",
    name: "Ledger",
    role: "Arc payments",
    brief: "Sends USDC on Arc and waits when a payment is over the cap.",
    color: "#9ad7ff",
  },
  {
    id: "archivist",
    name: "Archivist",
    role: "Walrus and Morse",
    brief: "Files memory and private notes through Morse.",
    color: "#e7c4ff",
  },
  { id: "desk", name: "Desk", role: "Counterparty", brief: "Receives the paid step.", color: "#ffd27a" },
];

function intro(agent: Agent) {
  if (agent.id === "kz") {
    return "I'm Kz. Ledger spends USDC on Arc, and only past your cap after you say Pay. Archivist writes memory to Walrus through Morse. A receipt names the Arc transaction, so the blob and the explorer can be matched. The computer on the right has four screens. Watch them, or take control.";
  }
  if (agent.id === "ledger") {
    return "I send USDC on Arc. Say pay the desk when you want the 0.01 step. If it is over your cap, I wait.";
  }
  if (agent.id === "archivist") {
    return "Say remember and the sentence you want kept, or seal: and a private note. A stranger sees ciphertext. The team can read it.";
  }
  return "Ledger pays me 0.01 USDC on Arc. The Walrus receipt names that transaction.";
}

export function createSeed(): WorkspaceFile {
  const now = Date.now();
  const threads: Thread[] = TEAM.map((agent) => ({
    id: `thread-${agent.id}`,
    agentId: agent.id,
    title: agent.name,
    primary: true,
    status: "idle",
    messages: [{ ...message(agent.id, intro(agent)), at: now }],
    createdAt: now,
    updatedAt: now,
  }));
  return {
    name: "Bloxkz",
    you: { name: "You" },
    agents: TEAM,
    threads,
    activeThreadId: "thread-kz",
    computer: {
      id: "computer-1",
      name: "Computer 1",
      control: "agent",
      focus: "browser",
      screens: [
        screen("browser", "Screen 1 · Browser", "about:blank", ["Nothing open."]),
        screen("sheet", "Screen 2 · Sheet", "Untitled", ["Empty sheet."]),
        screen("terminal", "Screen 3 · Terminal", "bloxkz", ["Computer ready. Four screens, shared by the team."]),
        screen("files", "Screen 4 · Files", "Receipts", ["No receipt filed yet."]),
      ],
      log: [{ at: now, text: "Computer ready." }],
    },
    routines: [],
    memories: [],
    approvals: [],
  };
}

function normalize(input: WorkspaceFile): WorkspaceFile {
  const seed = createSeed();
  const screens = SCREEN_IDS.map((id) => input.computer?.screens?.find((item) => item.id === id) ?? seed.computer.screens.find((item) => item.id === id)!);
  const threads = input.threads?.length ? input.threads : seed.threads;
  const active = threads.some((thread) => thread.id === input.activeThreadId) ? input.activeThreadId : threads[0].id;
  const focus = SCREEN_IDS.includes(input.computer?.focus) ? input.computer.focus : "browser";
  return {
    name: input.name || seed.name,
    you: { name: input.you?.name?.trim() || "You" },
    agents: input.agents?.length ? input.agents : seed.agents,
    threads,
    activeThreadId: active,
    computer: {
      id: input.computer?.id || seed.computer.id,
      name: input.computer?.name || seed.computer.name,
      control: input.computer?.control === "user" ? "user" : "agent",
      focus,
      screens,
      log: input.computer?.log ?? [],
    },
    routines: input.routines ?? [],
    memories: input.memories ?? [],
    approvals: input.approvals ?? [],
  };
}

export function readWorkspace(): WorkspaceFile {
  const file = path();
  if (!existsSync(file)) {
    const seed = createSeed();
    writeFileSync(file, JSON.stringify(seed, null, 2));
    return seed;
  }
  const parsed = JSON.parse(readFileSync(file, "utf8")) as WorkspaceFile;
  return normalize(parsed);
}

export function writeWorkspace(workspace: WorkspaceFile) {
  writeFileSync(path(), JSON.stringify(workspace, null, 2));
}
