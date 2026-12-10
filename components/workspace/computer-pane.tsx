"use client";

import { useState } from "react";
import type { Computer, ScreenId } from "@/lib/workspace/types";

function safeUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function clock(at: number) {
  if (!at) return "";
  return new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function ComputerPane({
  computer,
  working,
  busy,
  onFocus,
  onControl,
  onType,
}: {
  computer: Computer;
  working: boolean;
  busy: boolean;
  onFocus: (id: ScreenId) => void;
  onControl: (control: "user" | "agent") => void;
  onType: (text: string) => Promise<boolean>;
}) {
  const [line, setLine] = useState("");
  const focused = computer.screens.find((screen) => screen.id === computer.focus) ?? computer.screens[0];

  return (
    <aside className="computer">
      <header className="pane-head">
        <div>
          <h2>{computer.name}</h2>
          <p>
            <span className={working ? "live-dot on" : "live-dot"} />
            {computer.control === "user" ? "You have control" : "Watching"}
            {working ? " · working" : ""}
          </p>
        </div>
        <div className="head-actions">
          {computer.control === "user" ? (
            <button type="button" className="chip solid" disabled={busy} onClick={() => onControl("agent")}>Hand back</button>
          ) : (
            <button type="button" className="chip solid" disabled={busy} onClick={() => onControl("user")}>Take control</button>
          )}
        </div>
      </header>
      <div className="screens">
        {computer.screens.map((screen) => {
          const href = safeUrl(screen.heading);
          const selected = screen.id === computer.focus;
          return (
            <div
              key={screen.id}
              className={`screen ${screen.id}${selected ? " focused" : ""}`}
              role="button"
              tabIndex={0}
              aria-pressed={selected}
              onClick={() => onFocus(screen.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onFocus(screen.id);
                }
              }}
            >
              <div className="screen-top">
                <span>{screen.label}</span>
                <span>{clock(screen.updatedAt)}</span>
              </div>
              <div className="screen-heading">{screen.heading}</div>
              <ul className="screen-body">
                {screen.body.map((row, index) => <li key={`${screen.id}-${index}`}>{row}</li>)}
              </ul>
              {href ? (
                <a href={href} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>Open</a>
              ) : null}
            </div>
          );
        })}
      </div>
      {computer.control === "user" ? (
        <form
          className="control-form"
          onSubmit={(event) => {
            event.preventDefault();
            const text = line.trim();
            if (!text) return;
            void onType(text).then((ok) => {
              if (ok) setLine("");
            });
          }}
        >
          <label className="sr" htmlFor="screen-input">Type on {focused?.label ?? "the screen"}</label>
          <input
            id="screen-input"
            value={line}
            disabled={busy}
            placeholder={`Type on ${focused?.label ?? "the screen"}`}
            onChange={(event) => setLine(event.target.value)}
          />
          <button type="submit" className="send" disabled={busy || !line.trim()}>Put on screen</button>
        </form>
      ) : (
        <p className="control-note">The team has the keyboard. Take control to type on {focused?.label ?? "a screen"}.</p>
      )}
      <ol className="log">
        {computer.log.map((entry, index) => (
          <li key={`${entry.at}-${index}`}><time>{clock(entry.at)}</time> {entry.text}</li>
        ))}
      </ol>
    </aside>
  );
}
