"use client";

import { arcTxUrl, walrusBlobUrl } from "@/lib/arc/constants";
import type { Envelope } from "@/lib/workspace/types";

export type View = "chat" | "desk" | "memory" | "routines" | "team";

const NAV: { id: View; label: string; short: string }[] = [
  { id: "chat", label: "Chat", short: "Chat" },
  { id: "desk", label: "Desk", short: "Desk" },
  { id: "memory", label: "Memory", short: "Mem" },
  { id: "routines", label: "Routines", short: "Run" },
  { id: "team", label: "Team", short: "Team" },
];

export function Sidebar({
  data,
  view,
  collapsed,
  busy,
  onView,
  onOpenThread,
  onToggle,
}: {
  data: Envelope;
  view: View;
  collapsed: boolean;
  busy: boolean;
  onView: (view: View) => void;
  onOpenThread: (id: string) => void;
  onToggle: () => void;
}) {
  const { workspace, chain } = data;
  const active = workspace.activeThreadId;
  return (
    <aside className="side">
      <div className="side-top">
        {collapsed ? null : (
          <div className="brand">
            <h1>Bloxkz</h1>
            <p>Arc · Walrus · Morse</p>
          </div>
        )}
        <button type="button" className="icon-btn" onClick={onToggle} aria-label={collapsed ? "Show sidebar" : "Hide sidebar"}>
          {collapsed ? "»" : "«"}
        </button>
      </div>
      <nav className="nav" aria-label="Workspace">
        {NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            className={view === item.id ? "nav-btn active" : "nav-btn"}
            aria-current={view === item.id ? "page" : undefined}
            disabled={busy}
            onClick={() => onView(item.id)}
          >
            {collapsed ? item.short : item.label}
          </button>
        ))}
      </nav>
      {collapsed ? null : (
        <div className="side-scroll">
          <p className="side-label">Agents</p>
          {workspace.agents.map((agent) => {
            const primary = workspace.threads.find((thread) => thread.agentId === agent.id && thread.primary);
            const extras = workspace.threads.filter((thread) => thread.agentId === agent.id && !thread.primary);
            const needs = workspace.threads.some((thread) => thread.agentId === agent.id && thread.status === "needs-you");
            const last = primary?.messages.at(-1)?.text ?? agent.role;
            return (
              <div key={agent.id} className="agent-block">
                <button
                  type="button"
                  className={primary && active === primary.id && view === "chat" ? "agent-btn active" : "agent-btn"}
                  disabled={busy || !primary}
                  onClick={() => primary && onOpenThread(primary.id)}
                >
                  <span className="dot" style={{ background: agent.color }} />
                  <span className="agent-copy">
                    <strong>{agent.name}</strong>
                    <em>{last}</em>
                  </span>
                  {needs ? <span className="need">Needs you</span> : null}
                </button>
                {extras.map((thread) => (
                  <button
                    key={thread.id}
                    type="button"
                    className={active === thread.id && view === "chat" ? "thread-btn active" : "thread-btn"}
                    disabled={busy}
                    onClick={() => onOpenThread(thread.id)}
                  >
                    {thread.title}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      )}
      {collapsed ? null : (
        <footer className="side-foot">
          <p>{workspace.you.name}</p>
          <p>{chain.agentUsdc ?? "—"} USDC on the agent</p>
          <p>Cap {chain.cap} · step {chain.price}</p>
          <p>{chain.morseReady ? "Morse ready" : "Morse not configured"}</p>
          {chain.latest ? (
            <p className="foot-links">
              <a href={walrusBlobUrl(chain.latest.blobId)}>Latest blob</a>
              <a href={arcTxUrl(chain.latest.arcTx)}>Arc tx</a>
            </p>
          ) : (
            <p>No receipt yet.</p>
          )}
          {busy ? <p>Working…</p> : null}
        </footer>
      )}
    </aside>
  );
}
