"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChatPane } from "./chat-pane";
import { ComputerPane } from "./computer-pane";
import { DeskPane } from "./desk-pane";
import { MemoryPane, RoutinesPane, TeamPane } from "./extra-panes";
import { Sidebar, type View } from "./sidebar";
import type { Envelope, Every, ScreenId } from "@/lib/workspace/types";

export function AppShell() {
  const [data, setData] = useState<Envelope | null>(null);
  const [view, setView] = useState<View>("chat");
  const [pane, setPane] = useState<"nav" | "work" | "computer">("work");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [computerOpen, setComputerOpen] = useState(true);
  const busyRef = useRef(false);

  const reload = useCallback(async () => {
    const response = await fetch("/api/workspace");
    const json = (await response.json()) as Envelope & { error?: string };
    if (!response.ok) {
      setError(json.error ?? "Could not open the workspace.");
      return;
    }
    setData(json);
    setError("");
  }, []);

  useEffect(() => {
    void reload().catch(() => setError("Could not open the workspace."));
  }, [reload]);

  useEffect(() => {
    let stop = false;
    const id = setInterval(() => {
      if (stop || busyRef.current || document.visibilityState === "hidden") return;
      void fetch("/api/workspace")
        .then(async (response) => {
          if (!response.ok || stop || busyRef.current) return;
          const json = (await response.json()) as Envelope;
          if (!stop && !busyRef.current) setData(json);
        })
        .catch(() => undefined);
    }, 15000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, []);

  const send = useCallback(async (url: string, body: unknown) => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await response.json()) as Envelope & { error?: string };
      if (!response.ok) throw new Error(json.error ?? "Request failed.");
      setData(json);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Request failed.");
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  function pickView(next: View) {
    setView(next);
    setPane("work");
  }

  async function openThread(id: string) {
    setView("chat");
    setPane("work");
    await send("/api/threads", { action: "open", threadId: id });
  }

  if (!data) {
    return (
      <main className="boot">
        <h1>Bloxkz</h1>
        <p>{error || "Opening the workspace…"}</p>
        {error ? <button type="button" className="send" onClick={() => void reload()}>Try again</button> : null}
      </main>
    );
  }

  const showComputer = view === "chat" && computerOpen;
  return (
    <div className={`shell${collapsed ? " side-closed" : ""}${showComputer ? "" : " computer-closed"}`} data-pane={pane}>
      <Sidebar
        data={data}
        view={view}
        collapsed={collapsed}
        busy={busy}
        onView={pickView}
        onOpenThread={(id) => void openThread(id)}
        onToggle={() => setCollapsed((value) => !value)}
      />
      <section className="main">
        {error ? <p className="banner" role="alert">{error}</p> : null}
        {view === "chat" ? (
          <ChatPane
            data={data}
            busy={busy}
            computerOpen={computerOpen}
            onSend={(text) => send("/api/chat", { threadId: data.workspace.activeThreadId, text })}
            onApprove={(id, approve) => send("/api/approvals", { id, approve })}
            onNewThread={(agentId) => {
              setPane("work");
              void send("/api/threads", { action: "create", agentId });
            }}
            onToggleComputer={() => setComputerOpen((value) => !value)}
            onNotice={setError}
          />
        ) : (
          <div className="view-scroll">
            {view === "desk" ? <DeskPane chain={data.chain} onChanged={reload} /> : null}
            {view === "memory" ? (
              <MemoryPane
                data={data}
                busy={busy}
                onRemember={async (text) => {
                  const ok = await send("/api/memory", { text });
                  if (ok) {
                    setView("chat");
                    setPane("work");
                  }
                  return ok;
                }}
              />
            ) : null}
            {view === "routines" ? (
              <RoutinesPane
                data={data}
                busy={busy}
                onCreate={(body: { title: string; every: Every; agentId: string }) => send("/api/routines", { action: "create", ...body })}
                onRun={async (id) => {
                  const ok = await send("/api/routines", { action: "run", id });
                  if (ok) {
                    setView("chat");
                    setPane("work");
                  }
                  return ok;
                }}
                onToggle={(id) => send("/api/routines", { action: "toggle", id })}
              />
            ) : null}
            {view === "team" ? (
              <TeamPane
                data={data}
                busy={busy}
                onAdd={async (body) => {
                  const ok = await send("/api/agents", body);
                  if (ok) {
                    setView("chat");
                    setPane("work");
                  }
                  return ok;
                }}
                onOpen={(id) => void openThread(id)}
                onProfile={(name) => send("/api/profile", { name })}
              />
            ) : null}
          </div>
        )}
      </section>
      <ComputerPane
        computer={data.workspace.computer}
        working={busy && view === "chat"}
        busy={busy}
        onFocus={(screen: ScreenId) => void send("/api/control", { screen })}
        onControl={(control) => void send("/api/control", { control, screen: data.workspace.computer.focus })}
        onType={(text) => send("/api/control", { control: "user", screen: data.workspace.computer.focus, text })}
      />
      <nav className="mobile-tabs" aria-label="Panels">
        <button type="button" aria-current={pane === "nav" ? "page" : undefined} onClick={() => setPane("nav")}>Menu</button>
        <button type="button" aria-current={pane === "work" ? "page" : undefined} onClick={() => setPane("work")}>Work</button>
        <button type="button" aria-current={pane === "computer" ? "page" : undefined} onClick={() => setPane("computer")}>Computer</button>
      </nav>
    </div>
  );
}
