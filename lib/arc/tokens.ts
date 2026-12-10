import { createPublicClient, erc20Abi, formatUnits, http } from "viem";
import { ARC_CHAIN_ID, arcTestnet, USDC_ADDRESS, USDC_DECIMALS } from "./constants";

const client = createPublicClient({
  chain: arcTestnet,
  transport: http(),
});

export async function usdcBalance(address: `0x${string}`): Promise<bigint> {
  return client.readContract({
    address: USDC_ADDRESS,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [address],
  });
}

export function formatUsdc(amount: bigint): string {
  return formatUnits(amount, USDC_DECIMALS);
}

export function explorerChainId() {
  return ARC_CHAIN_ID;
}
