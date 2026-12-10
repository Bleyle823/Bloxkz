# Bloxkz

An agent that pays USDC on Arc and files the receipt on Walrus through Morse. The receipt names the Arc transaction. Anyone can open the blob and match it to the explorer.

Agents that spend money usually leave the proof in a chat log. That log disappears with the server. Bloxkz keeps the payment on Arc and the reason on Walrus, tied together by the transaction hash inside the Morse entry.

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

Walrus testnet can wipe stored blobs when the network resets. The workflow entry is stored for 12 epochs and is not deletable by the app, which does not protect it from a testnet reset.

## Demo

See [DEMO.md](DEMO.md). Keep the recording under two minutes.

## Git workflow

Topic branches merge into `develop`, then `develop` merges into `main`. See [.cursor/skills/bloxkz-git-flow/SKILL.md](.cursor/skills/bloxkz-git-flow/SKILL.md).