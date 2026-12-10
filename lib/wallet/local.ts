import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";

function readKey(name: string): `0x${string}` | null {
  const raw = process.env[name]?.trim();
  if (!raw) return null;
  const hex = raw.startsWith("0x") ? raw : `0x${raw}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error(`${name} must be a 32-byte hex private key.`);
  }
  return hex as `0x${string}`;
}

export function agentAccount(): PrivateKeyAccount {
  const key = readKey("ARC_AGENT_PRIVATE_KEY");
  if (!key) throw new Error("Set ARC_AGENT_PRIVATE_KEY in .env.local.");
  return privateKeyToAccount(key);
}

export function sellerAccount(): PrivateKeyAccount {
  const key = readKey("ARC_SELLER_PRIVATE_KEY");
  if (!key) throw new Error("Set ARC_SELLER_PRIVATE_KEY in .env.local.");
  return privateKeyToAccount(key);
}

export function agentAddress(): string | null {
  try {
    return agentAccount().address;
  } catch {
    return null;
  }
}

export function sellerAddress(): string | null {
  try {
    return sellerAccount().address;
  } catch {
    return null;
  }
}
