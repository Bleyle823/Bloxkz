import type { Every } from "./types";

export type Plan =
  | { kind: "control"; control: "user" | "agent" }
  | { kind: "routine"; title: string; every: Every }
  | { kind: "pay" }
  | { kind: "remember"; text: string }
  | { kind: "seal"; text: string }
  | { kind: "handoff"; agentId: string; task: string }
  | { kind: "sheet"; title: string }
  | { kind: "lookup"; query: string; url: string }
  | { kind: "computer"; note: string }
  | { kind: "chat"; text: string };

const DEFAULT_AGENTS = ["kz", "ledger", "archivist", "desk"];

function escapeReg(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function wantsPay(text: string) {
  if (/^(pay|settle)\b/i.test(text)) return true;
  if (/^run$/i.test(text)) return true;
  return /\b(pay the desk|file (a|the) receipt|settle on arc)\b/i.test(text);
}

export function sheetRows(text: string): string[] {
  const stripped = text
    .replace(/lead list/gi, " ")
    .replace(/\b(build|make|create|draft|spreadsheet|table|rows?|of|a|the|please)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const parts = stripped.split(/,|\/|\band\b/i).map((part) => part.trim()).filter((part) => part.length > 1);
  if (parts.length >= 2) return parts.slice(0, 6).map((part, index) => `${index + 1}. ${part}`);
  if (stripped.length > 1) return [`1. ${stripped.slice(0, 80)}`, "2. Add the next name", "3. Add the next name"];
  return ["1. Add a name", "2. Add a name", "3. Add a name"];
}

export function planIntent(text: string, agentIds: readonly string[] = DEFAULT_AGENTS): Plan {
  const t = text.trim();
  if (/^take control\b/i.test(t)) return { kind: "control", control: "user" };
  if (/^hand (it )?back\b/i.test(t)) return { kind: "control", control: "agent" };

  if (/\b(routine|remind me|every (hour|day|week))\b/i.test(t)) {
    let every: Every = "day";
    if (/\bevery hour\b/i.test(t)) every = "hour";
    else if (/\bevery week\b/i.test(t)) every = "week";
    const title = t
      .replace(/\b(please\s+)?(set|add|create)\b/gi, " ")
      .replace(/\b(a\s+)?routine\b/gi, " ")
      .replace(/\bremind me\b/gi, " ")
      .replace(/\bevery (hour|day|week)\b/gi, " ")
      .replace(/\bto\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    return { kind: "routine", title: title || "Check the workspace", every };
  }

  if (wantsPay(t)) return { kind: "pay" };

  const memory = t.match(/^(?:please\s+)?(?:remember|keep in memory|note that)\b[:,]?\s*(.*)$/i);
  if (memory) return { kind: "remember", text: memory[1].trim() };

  const seal = t.match(/^(?:seal|private note)(?:\s+the\s+note)?\b[:,]?\s*(.*)$/i);
  if (seal) return { kind: "seal", text: seal[1].trim() };

  const ids = agentIds.map((id) => id.trim()).filter(Boolean);
  if (ids.length) {
    const group = ids.map(escapeReg).join("|");
    const asked = t.match(new RegExp(`\\b(?:ask|tell)\\s+(${group})\\b[:,]?\\s*(.*)$`, "i"));
    if (asked) return { kind: "handoff", agentId: asked[1].toLowerCase(), task: asked[2].trim() };
    const direct = t.match(new RegExp(`^(${group})\\b[:,]\\s*(.*)$`, "i"));
    if (direct) return { kind: "handoff", agentId: direct[1].toLowerCase(), task: direct[2].trim() };
  }

  if (/\b(cap|balance)\b/i.test(t) && /\b(what|how much|show|check)\b/i.test(t)) {
    return { kind: "handoff", agentId: "ledger", task: t };
  }
  if (/\b(remembered|memories|memory)\b/i.test(t) && /\b(what|show|list)\b/i.test(t)) {
    return { kind: "handoff", agentId: "archivist", task: t };
  }

  if (/\b(spreadsheet|lead list|table|rows)\b/i.test(t)) return { kind: "sheet", title: t };

  const url = t.match(/https?:\/\/[^\s)]+/);
  if (url) return { kind: "lookup", query: t, url: url[0].replace(/[.,]$/, "") };
  if (/\b(open|look up|lookup|search|browse|go to)\b/i.test(t)) {
    if (/\b(arc explorer|explorer)\b/i.test(t)) {
      return { kind: "lookup", query: t, url: "https://explorer.testnet.arc.io" };
    }
    if (/\bwalrus\b/i.test(t)) {
      return { kind: "lookup", query: t, url: "https://aggregator.walrus-testnet.walrus.space" };
    }
    if (/\bsui\b/i.test(t)) return { kind: "lookup", query: t, url: "https://suiscan.xyz/testnet" };
    return { kind: "lookup", query: t, url: "" };
  }

  if (/\b(terminal|screen|computer)\b/i.test(t)) return { kind: "computer", note: t };
  return { kind: "chat", text: t };
}
