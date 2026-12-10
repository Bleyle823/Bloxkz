# Bloxkz agent workspace

Bloxkz stays the Arc, Walrus, and Morse app. The new surface is the agent workspace Bops is built around: a team you talk to, threads, routines, approvals before money moves, and a computer with four screens you can watch or take over.

Bops at `C:\Users\Omen\Desktop\bops-main` is a complete source repository (Electron, Next.js, Orgo, OpenAI, Honcho, Composio, and the channel servers). Reverse-engineering a binary would not add facts the source does not already contain, so this plan is taken from that tree and from the Bloxkz payment flow that already runs. The Bloxkz code is written for this repo. It is not a paste of the Bops sources. Bops is under the Functional Source License, which allows use and change and does not allow offering that product as a competing hosted service. Shipping Bops itself as the hackathon app would miss the point: the hackathon systems are Arc, Walrus, and Morse.

## What stays

These already work and stay the source of truth for money and files:

- Arc testnet USDC, paid as an x402 exact authorization to the desk (`lib/arc/x402.ts`).
- Spend cap. Over the cap, the run waits for Pay or Don't (`lib/agents/workflow.ts`).
- Morse publication with `memory` and `workflows` collections. A workflow entry’s blob names the Arc transaction.
- Seal private note. A public read is ciphertext. The team key can decrypt it.
- Wallet funding from the browser, balances, prove-by-reading-the-blob, and `npm run setup:morse`.
- Local index in `data/`, which is not committed.

The old desk actions remain on the Desk view: connect a wallet, send USDC to the agent, set the cap, Run, Read it back, Read as stranger, Read as team.

## What the workspace adds

The home page is no longer only the card grid. It is a three-column app.

- Sidebar: agents, their threads, routines, memory, desk, and the latest receipt.
- Chat: one transcript per thread. The lead is Kz. Ledger, Archivist, and Desk start on the team. More agents can be added.
- Computer: four screens (browser, sheet, terminal, files), a watch state, and take control / hand back. Typing while you have control lands on the focused screen.
- Approvals inside the chat when a desk payment is over the cap.
- Routines you can save, pause, and run. A routine never spends USDC by itself.
- Memory list. “Remember …” writes a Morse entry when the publisher is configured, and stays on this machine when it is not.

## What replaces a Bops subsystem

| Bops | Bloxkz |
| --- | --- |
| Orgo cloud computer, VNC, four real displays | Local computer session with four screens the agents update. Watch and take control are real controls on that session. There is no remote VM. |
| Honcho memory | Morse `memory` collection on Walrus. The welcome entry from setup is still the note a paid run reads. |
| Plans, AI credit, card billing | Arc USDC. The cap is the limit. The desk price stays 0.01 USDC. |
| “Asks before paying” | Same Pay / Don't gate, now in the chat and still on the Desk. |
| Composio and the app vault | Not ported. The tools are pay, remember, seal, the computer, handoff, and routines. |
| Slack, Telegram, Discord, AgentMail, AgentPhone | Not ported. The team talks in this app. Those need the vendors’ accounts and webhooks. |
| macOS Keychain vault | Arc keys stay in `.env.local`. Private notes use Seal. |
| Electron shell on port 3210 | Next.js on port 3210, which this repo already used. |
| OpenAI computer-use tool | The agent updates the four screens itself. If `OPENAI_API_KEY` is set, it only phrases Kz’s ordinary replies. Payments, blobs, and transaction hashes never come from the model. |

## Agent loop

A chat message is classified, then executed.

1. Take control or hand back.
2. Save a routine when the message is a reminder or says every hour, day, or week.
3. Pay the desk when the message is an explicit pay, settle, or “file a receipt”.
4. Remember, or seal a private note.
5. Hand the rest to a named teammate, or answer a cap / memory question.
6. Fill the sheet, open a URL on the browser screen, or write the terminal.
7. Otherwise reply in character. Kz can use the optional model. The other replies stay fixed so a demo does not drift.

Paying under the cap calls the existing `runWorkflow`. The agent reads the welcome memory, settles 0.01 USDC on Arc, and publishes the workflow entry. The chat stores the entry id, blob id, and Arc hash. The computer shows the explorer hash, the settle line, and the receipt file.

Paying over the cap does not call the chain. Ledger posts Pay and Don't. Pay calls `runWorkflow(true)`. Don't leaves the USDC where it is.

A failed settle is a message in the thread. The copy tells you to check the desk balances before paying again, because a publish can fail after Arc has already moved funds.

## Computer

One computer, shared by the team, matching the Free and Pro shape in Bops (many agents, one machine).

- Screen 1 browser. A URL the user named, or the Arc explorer after a payment. The screen does not iframe arbitrary sites.
- Screen 2 sheet. Rows come from names in the user’s sentence. The sheet does not invent companies.
- Screen 3 terminal. Short status lines.
- Screen 4 files. Receipts and memory entries.

“Watching” means the agent holds the keyboard. “You have control” means keystrokes go to the focused screen until you hand it back. A chat command can still update a screen, because that command is a new instruction.

The Desk’s Run button writes the same Morse index. The next workspace load copies a new receipt onto the files screen if that entry id is not there yet.

## Data

`data/workspace.json` holds agents, threads, the computer, routines, memories, and approvals. `data/morse-index.json` and `data/cap.json` stay as they are. Writes to the workspace go through one in-process lock so a payment and a receipt note cannot clobber each other.

API:

- `GET /api/workspace`
- `POST /api/chat`
- `POST /api/approvals`
- `POST /api/control`
- `POST /api/routines`
- `POST /api/agents`
- `POST /api/threads`
- `POST /api/memory`
- `POST /api/profile`

`GET /api/state`, `POST /api/run`, `POST /api/cap`, `POST /api/prove`, `GET /api/seal` stay. The desk view still uses them.

## Demo

1. Open the app. Kz is in the chat. The computer is on the right.
2. Fund the agent from Desk if the balance is empty.
3. In the chat, say “Pay the desk”. Under the cap, Ledger settles and posts the blob and the Arc transaction. Over the cap, Pay and Don't appear.
4. Open the blob and the explorer from the message.
5. Say “Remember the receipt names the Arc transaction.” Archivist files it when Morse is configured.
6. On Desk, Read it back, then Read as stranger and Read as team.
7. Say “Open https://explorer.testnet.arc.io” and take control of screen 1. Hand it back.
8. Say “Every day check the receipt”, then run that routine. It does not send USDC.

## Checks

- `npm test` covers receipt matching and the message classifier.
- `npm run typecheck` covers the app.
- The chat, an over-cap approval, the computer controls, and the desk balances are exercised in the browser.

## Left out on purpose

Live VNC, a real cloud VM, Slack, Telegram, Discord, phone, email inboxes, 1,400 connected apps, billing plans, and the Electron packager. They need Orgo, Composio, AgentMail, AgentPhone, or a Mac with Apple silicon. They do not make the Arc transaction show up inside a Walrus blob. That is the hackathon claim, and it still runs through the same settle-and-publish path as before.
