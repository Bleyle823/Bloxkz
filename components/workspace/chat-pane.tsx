"use client";

import { useEffect, useRef, useState } from "react";
import { arcTxUrl, walrusBlobUrl } from "@/lib/arc/constants";
import type { Envelope } from "@/lib/workspace/types";

const PROMPTS = [
  "Pay the desk",
  "Remember the receipt names the Arc transaction",
  "Open https://explorer.testnet.arc.io",
  "Build a lead list of ada and nova",
];

type SpeechResult = { results: { [index: number]: { [index: number]: { transcript: string } } } };
type SpeechRec = {
  lang: string;
  start: () => void;
  onresult: ((event: SpeechResult) => void) | null;
  onend: (() => void) | null;
};

function recognition() {
  const host = window as Window & {
    SpeechRecognition?: new () => SpeechRec;
    webkitSpeechRecognition?: new () => SpeechRec;
  };
  const Ctor = host.SpeechRecognition ?? host.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

function clock(at: number) {
  return new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function ChatPane({
  data,
  busy,
  computerOpen,
  onSend,
  onApprove,
  onNewThread,
  onToggleComputer,
  onNotice,
}: {
  data: Envelope;
  busy: boolean;
  computerOpen: boolean;
  onSend: (text: string) => Promise<boolean>;
  onApprove: (id: string, approve: boolean) => Promise<boolean>;
  onNewThread: (agentId: string) => void;
  onToggleComputer: () => void;
  onNotice: (text: string) => void;
}) {
  const thread = data.workspace.threads.find((item) => item.id === data.workspace.activeThreadId) ?? data.workspace.threads[0];
  const agent = data.workspace.agents.find((item) => item.id === thread?.agentId);
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const userCount = thread?.messages.filter((item) => item.role === "user").length ?? 0;

  useEffect(() => {
    const node = logRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [thread?.id, thread?.messages.length]);

  if (!thread || !agent) return <p className="empty">No thread is open.</p>;

  async function send(text: string) {
    const clean = text.trim();
    if (!clean || busy) return;
    const ok = await onSend(clean);
    if (ok) setDraft("");
  }

  function listen() {
    const rec = recognition();
    if (!rec) {
      onNotice("This browser has no speech recognition. Type the message instead.");
      return;
    }
    rec.lang = "en-US";
    rec.onresult = (event) => setDraft(event.results[0]?.[0]?.transcript ?? "");
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  }

  return (
    <div className="chat">
      <header className="pane-head">
        <div>
          <h2>
            <span className="dot" style={{ background: agent.color }} />
            {agent.name}
          </h2>
          <p>{busy ? "Working…" : agent.role}</p>
        </div>
        <div className="head-actions">
          <button type="button" className="chip" disabled={busy} onClick={() => onNewThread(agent.id)}>New thread</button>
          <button type="button" className="chip" onClick={onToggleComputer}>{computerOpen ? "Hide computer" : "Show computer"}</button>
        </div>
      </header>
      <div className="chat-log" ref={logRef}>
        {thread.messages.map((message) => {
          const speaker = data.workspace.agents.find((item) => item.id === message.agentId);
          const mine = message.role === "user";
          return (
            <article key={message.id} className={mine ? "bubble mine" : "bubble"}>
              {mine ? null : <p className="who"><span className="dot" style={{ background: speaker?.color ?? "#d6ff4a" }} />{speaker?.name ?? "Agent"}</p>}
              <p>{message.text}</p>
              {message.receipt ? (
                <p className="links">
                  <a href={walrusBlobUrl(message.receipt.blobId)}>Walrus blob</a>
                  <a href={arcTxUrl(message.receipt.arcTx)}>Arc tx</a>
                  <span>Entry {message.receipt.entryId}</span>
                </p>
              ) : null}
              {message.approval?.status === "open" ? (
                <div className="ask">
                  <button type="button" className="send" disabled={busy} onClick={() => void onApprove(message.approval!.id, true)}>Pay</button>
                  <button type="button" className="chip" disabled={busy} onClick={() => void onApprove(message.approval!.id, false)}>Don&apos;t</button>
                </div>
              ) : message.approval ? (
                <p className="ask-state">{message.approval.status === "paid" ? "Paid" : "Left in place"}</p>
              ) : null}
              <time dateTime={new Date(message.at).toISOString()}>{clock(message.at)}</time>
            </article>
          );
        })}
      </div>
      {userCount === 0 ? (
        <div className="prompts">
          {PROMPTS.map((prompt) => (
            <button key={prompt} type="button" className="chip" disabled={busy} onClick={() => void send(prompt)}>{prompt}</button>
          ))}
        </div>
      ) : null}
      <form
        className="composer"
        onSubmit={(event) => {
          event.preventDefault();
          void send(draft);
        }}
      >
        <label className="sr" htmlFor="composer">Message {agent.name}</label>
        <textarea
          id="composer"
          rows={2}
          value={draft}
          disabled={busy}
          placeholder={`Message ${agent.name}`}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void send(draft);
            }
          }}
        />
        <button type="button" className="chip" disabled={busy} onClick={listen}>{listening ? "Listening…" : "Mic"}</button>
        <button type="submit" className="send" disabled={busy || !draft.trim()}>Send</button>
      </form>
    </div>
  );
}
