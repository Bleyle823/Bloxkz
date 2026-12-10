import { defineChain } from "viem";

/** Arc testnet. USDC is the native gas token; the ERC-20 interface uses 6 decimals. */
export const arcTestnet = defineChain({
  id: 5042002,
  name: "Arc Testnet",
  nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://rpc.testnet.arc.io"] },
  },
  blockExplorers: {
    default: { name: "Arc Testnet Explorer", url: "https://explorer.testnet.arc.io" },
  },
  testnet: true,
});

export const ARC_CHAIN_ID = 5042002;
export const ARC_CAIP2 = "eip155:5042002";
export const USDC_ADDRESS = "0x3600000000000000000000000000000000000000" as const;
export const USDC_DECIMALS = 6;

/** One desk call. 0.01 USDC, so a faucet drip covers several runs. */
export const DESK_PRICE = 10_000n;

export const FACILITATOR_BASE = "https://api.circle.com/v1/facilitator/x402";

export const WALRUS_AGGREGATOR = "https://aggregator.walrus-testnet.walrus.space/v1/blobs";

export function arcTxUrl(hash: string) {
  return `https://explorer.testnet.arc.io/tx/${hash}`;
}

export function walrusBlobUrl(blobId: string) {
  return `${WALRUS_AGGREGATOR}/${blobId}`;
}

export function suiTxUrl(digest: string) {
  return `https://suiscan.xyz/testnet/tx/${digest}`;
}
