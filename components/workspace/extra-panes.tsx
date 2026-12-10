"use client";

import { useEffect, useState } from "react";
import { walrusBlobUrl } from "@/lib/arc/constants";
import type { Envelope, Every } from "@/lib/workspace/types";

function clock(at: number) {
  return new Date(at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function MemoryPane({
  data,
  busy,
  onRemember,
}: {
  data: Envelope;
  busy: boolean;
  onRemember: (text: string) => Promise<boolean>;
}) {
  const [text, setText] = useState("");
  return (
    <div className="panel">
      <h2>Memory</h2>
      <p className="lede">Archivist writes this through Morse when the publisher is configured. Otherwise it stays in the workspace file on this machine.</p>
      <form
        className="stack-form"
        onSubmit={(event) => {
          event.preventDefault();
          void onRemember(text).then((ok) => {
            if (ok) setText("");
          });
        }}
      >
        <label>Remember
          <textarea rows={3} value={text} disabled={busy} onChange={(event) => setText(event.target.value)} />
        </label>
        <button type="submit" className="send" disabled={busy || !text.trim()}>File it</button>
      </form>
      {data.workspace.memories.length === 0 ? <p>Nothing stored yet.</p> : null}
      <ul className="plain-list">
        {data.workspace.memories.map((item) => (
          <li key={item.id}>
            <p>{item.text}</p>
            <p className="meta">
              {clock(item.at)} · {item.where === "walrus" ? `Walrus entry ${item.entryId}` : "On this machine"}
              {item.blobId ? <> · <a href={walrusBlobUrl(item.blobId)}>blob</a></> : null}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RoutinesPane({
  data,
  busy,
  onCreate,
  onRun,
  onToggle,
}: {
  data: Envelope;
  busy: boolean;
  onCreate: (body: { title: string; every: Every; agentId: string }) => Promise<boolean>;
  onRun: (id: string) => Promise<boolean>;
  onToggle: (id: string) => Promise<boolean>;
}) {
  const [title, setTitle] = useState("");
  const [every, setEvery] = useState<Every>("day");
  const [agentId, setAgentId] = useState(data.workspace.agents[0]?.id ?? "kz");
  return (
    <div className="panel">
      <h2>Routines</h2>
      <p className="lede">A routine runs when you press Run. It does not spend USDC. Say pay the desk in the chat for that.</p>
      <form
        className="stack-form"
        onSubmit={(event) => {
          event.preventDefault();
          void onCreate({ title, every, agentId }).then((ok) => {
            if (ok) setTitle("");
          });
        }}
      >
        <label>Title
          <input value={title} disabled={busy} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <label>Every
          <select value={every} disabled={busy} onChange={(event) => setEvery(event.target.value as Every)}>
            <option value="hour">Hour</option>
            <option value="day">Day</option>
            <option value="week">Week</option>
          </select>
        </label>
        <label>Agent
          <select value={agentId} disabled={busy} onChange={(event) => setAgentId(event.target.value)}>
            {data.workspace.agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
          </select>
        </label>
        <button type="submit" className="send" disabled={busy || !title.trim()}>Save routine</button>
      </form>
      {data.workspace.routines.length === 0 ? <p>No routines yet. You can also tell Kz, “Every day check the receipt.”</p> : null}
      <ul className="plain-list">
        {data.workspace.routines.map((routine) => {
          const agent = data.workspace.agents.find((item) => item.id === routine.agentId);
          return (
            <li key={routine.id}>
              <p><strong>{routine.title}</strong></p>
              <p className="meta">{agent?.name ?? routine.agentId} · every {routine.every} · {routine.enabled ? "on" : "paused"}{routine.lastRunAt ? ` · last ${clock(routine.lastRunAt)}` : ""}</p>
              <div className="row">
                <button type="button" className="send" disabled={busy || !routine.enabled} onClick={() => void onRun(routine.id)}>Run</button>
                <button type="button" className="chip" disabled={busy} onClick={() => void onToggle(routine.id)}>{routine.enabled ? "Pause" : "Resume"}</button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function TeamPane({
  data,
  busy,
  onAdd,
  onOpen,
  onProfile,
}: {
  data: Envelope;
  busy: boolean;
  onAdd: (body: { name: string; role: string; brief: string }) => Promise<boolean>;
  onOpen: (threadId: string) => void;
  onProfile: (name: string) => Promise<boolean>;
}) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [brief, setBrief] = useState("");
  const [you, setYou] = useState(data.workspace.you.name);

  useEffect(() => {
    setYou(data.workspace.you.name);
  }, [data.workspace.you.name]);

  return (
    <div className="panel">
      <h2>Team</h2>
      <p className="lede">Kz runs the team. Ledger pays on Arc. Archivist files Walrus. Desk is the counterparty. Add a specialist when the work needs one.</p>
      <form
        className="stack-form"
        onSubmit={(event) => {
          event.preventDefault();
          void onProfile(you);
        }}
      >
        <label>Your name
          <input value={you} disabled={busy} onChange={(event) => setYou(event.target.value)} />
        </label>
        <button type="submit" className="chip" disabled={busy || !you.trim()}>Save name</button>
      </form>
      <ul className="plain-list">
        {data.workspace.agents.map((agent) => {
          const thread = data.workspace.threads.find((item) => item.agentId === agent.id && item.primary);
          return (
            <li key={agent.id}>
              <p><span className="dot" style={{ background: agent.color }} /> <strong>{agent.name}</strong> · {agent.role}</p>
              <p className="meta">{agent.brief}</p>
              {thread ? <button type="button" className="chip" disabled={busy} onClick={() => onOpen(thread.id)}>Open chat</button> : null}
            </li>
          );
        })}
      </ul>
      <form
        className="stack-form"
        onSubmit={(event) => {
          event.preventDefault();
          void onAdd({ name, role, brief }).then((ok) => {
            if (ok) {
              setName("");
              setRole("");
              setBrief("");
            }
          });
        }}
      >
        <h3>Add an agent</h3>
        <label>Name
          <input value={name} disabled={busy} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>Role
          <input value={role} disabled={busy} onChange={(event) => setRole(event.target.value)} />
        </label>
        <label>What they do
          <input value={brief} disabled={busy} onChange={(event) => setBrief(event.target.value)} />
        </label>
        <button type="submit" className="send" disabled={busy || !name.trim() || !role.trim()}>Add</button>
      </form>
    </div>
  );
}
