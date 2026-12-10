# Bloxkz

A team of agents that pays USDC on Arc and files the receipt on Walrus through Morse. The receipt names the Arc transaction. Anyone can open the blob and match it to the explorer.

Kz runs the team. Ledger sends the payment. Archivist writes memory. The desk is the counterparty. The computer on the right has four screens: watch them, or take control. Chat, routines, and approvals sit next to the original desk: fund the agent, set a cap, prove the blob, and read the sealed note.

The plan for what came from the agent-workspace shape, and what Arc, Walrus, and Morse replace, is in [docs/plan.md](docs/plan.md).

## What you need

- Node 22
- An Arc testnet key for the agent and another for the desk (`0x` hex). Fund both from the [Circle faucet](https://faucet.circle.com).
- A Sui testnet key (`suiprivkey1...`) with SUI for gas and WAL for storage.

```bash
npm install
copy .env.example .env.local
```

Fill `ARC_AGENT_PRIVATE_KEY`, `ARC_SELLER_PRIVATE_KEY`, and `MORSE_PRIVATE_KEY`. Then:

```bash
npm run setup:morse
npm run dev
```

Paste the printed `MORSE_PUBLICATION`, `MORSE_PUBLISHER_CAP`, `MORSE_WELCOME_ENTRY`, and `MORSE_SEAL_ENTRY` into `.env.local` and restart. Open http://localhost:3210.

`OPENAI_API_KEY` is optional. It only phrases Kz's ordinary replies. A payment still goes through Arc, and the receipt still goes through Morse.

Walrus testnet can wipe stored blobs when the network resets. The workflow entry is stored for 12 epochs and is not deletable by the app, which does not protect it from a testnet reset.

## Demo

See [DEMO.md](DEMO.md). Keep the recording under two minutes.

## Git workflow

Topic branches merge into `develop`, then `develop` merges into `main`. See [.cursor/skills/bloxkz-git-flow/SKILL.md](.cursor/skills/bloxkz-git-flow/SKILL.md).
