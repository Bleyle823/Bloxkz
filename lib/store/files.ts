import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const dir = () => {
  const path = join(process.cwd(), "data");
  mkdirSync(path, { recursive: true });
  return path;
};

export type WelcomeRecord = {
  entryId: number;
  blobId: string;
  digest: string;
};

export type SealRecord = {
  entryId: number;
  blobId: string;
  digest: string;
  sealIdHex: string;
};

export type WorkflowRecord = {
  entryId: number;
  blobId: string;
  digest: string;
  arcTx: string;
  readEntryId: number;
  readBlobId: string;
};

export type MorseIndex = {
  welcome: WelcomeRecord | null;
  seal: SealRecord | null;
  workflows: WorkflowRecord[];
};

const empty = (): MorseIndex => ({ welcome: null, seal: null, workflows: [] });

export function readIndex(): MorseIndex {
  const path = join(dir(), "morse-index.json");
  if (!existsSync(path)) return empty();
  const parsed = JSON.parse(readFileSync(path, "utf8")) as MorseIndex;
  return {
    welcome: parsed.welcome ?? null,
    seal: parsed.seal ?? null,
    workflows: parsed.workflows ?? [],
  };
}

export function writeIndex(index: MorseIndex) {
  writeFileSync(join(dir(), "morse-index.json"), JSON.stringify(index, null, 2));
}

export function readCapAtomic(): bigint {
  const fromEnv = process.env.SPEND_CAP_USDC?.trim();
  const path = join(dir(), "cap.json");
  if (existsSync(path)) {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as { atomic?: string };
    if (parsed.atomic) return BigInt(parsed.atomic);
  }
  if (fromEnv && Number.isFinite(Number(fromEnv))) {
    return BigInt(Math.round(Number(fromEnv) * 1_000_000));
  }
  return 1_000_000n;
}

export function writeCapAtomic(atomic: bigint) {
  writeFileSync(join(dir(), "cap.json"), JSON.stringify({ atomic: atomic.toString() }));
}
