import { keccak256, toBytes, toHex, type Hex } from "viem";
import { agentAccount, sellerAccount } from "@/lib/wallet/local";
import {
  ARC_CAIP2,
  ARC_CHAIN_ID,
  DESK_PRICE,
  FACILITATOR_BASE,
  USDC_ADDRESS,
} from "./constants";

export type PaymentRequirements = {
  scheme: "exact";
  network: string;
  amount: string;
  asset: string;
  payTo: string;
  maxTimeoutSeconds: number;
  extra: { name: string; version: string; assetTransferMethod?: string };
};

export type SignedAuthorization = {
  from: string;
  to: string;
  value: string;
  validAfter: string;
  validBefore: string;
  nonce: Hex;
  signature: Hex;
};

export function deskRequirements(): PaymentRequirements {
  return {
    scheme: "exact",
    network: ARC_CAIP2,
    amount: DESK_PRICE.toString(),
    asset: USDC_ADDRESS,
    payTo: sellerAccount().address,
    maxTimeoutSeconds: 60,
    extra: { name: "USDC", version: "2", assetTransferMethod: "eip3009" },
  };
}

export async function signExactAuthorization(): Promise<SignedAuthorization> {
  const buyer = agentAccount();
  const payTo = sellerAccount().address;
  const nonce = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const validBefore = BigInt(Math.floor(Date.now() / 1000) + 3600);
  const authorization = {
    from: buyer.address,
    to: payTo,
    value: DESK_PRICE,
    validAfter: 0n,
    validBefore,
    nonce,
  };
  const signature = await buyer.signTypedData({
    domain: {
      name: "USDC",
      version: "2",
      chainId: ARC_CHAIN_ID,
      verifyingContract: USDC_ADDRESS,
    },
    types: {
      TransferWithAuthorization: [
        { name: "from", type: "address" },
        { name: "to", type: "address" },
        { name: "value", type: "uint256" },
        { name: "validAfter", type: "uint256" },
        { name: "validBefore", type: "uint256" },
        { name: "nonce", type: "bytes32" },
      ],
    },
    primaryType: "TransferWithAuthorization",
    message: authorization,
  });
  return {
    from: authorization.from,
    to: authorization.to,
    value: authorization.value.toString(),
    validAfter: "0",
    validBefore: validBefore.toString(),
    nonce,
    signature,
  };
}

function paymentId() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return `pay_${Buffer.from(bytes).toString("hex")}`;
}

export function buildSettleBody(auth: SignedAuthorization, resourceUrl: string) {
  const requirements = deskRequirements();
  const id = paymentId();
  return {
    x402Version: 2,
    paymentPayload: {
      x402Version: 2,
      resource: {
        url: resourceUrl,
        description: "Bloxkz desk note",
        mimeType: "application/json",
      },
      accepted: requirements,
      payload: {
        signature: auth.signature,
        authorization: {
          from: auth.from,
          to: auth.to,
          value: auth.value,
          validAfter: auth.validAfter,
          validBefore: auth.validBefore,
          nonce: auth.nonce,
        },
      },
      extensions: {
        "payment-identifier": { info: { required: true, id } },
      },
    },
    paymentRequirements: requirements,
  };
}

async function sellerProof(purpose: "verify" | "settle" | "status", method: string, body: string) {
  const account = sellerAccount();
  const payTo = account.address;
  const nonce = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const issuedAt = Math.floor(Date.now() / 1000);
  const expiresAt = issuedAt + 300;
  const signature = await account.signTypedData({
    domain: {
      name: "Circle Facilitator Seller Request",
      version: "1",
      chainId: ARC_CHAIN_ID,
    },
    types: {
      SellerRequest: [
        { name: "purpose", type: "string" },
        { name: "method", type: "string" },
        { name: "bodyHash", type: "bytes32" },
        { name: "network", type: "string" },
        { name: "payTo", type: "address" },
        { name: "nonce", type: "bytes32" },
        { name: "issuedAt", type: "uint64" },
        { name: "expiresAt", type: "uint64" },
      ],
    },
    primaryType: "SellerRequest",
    message: {
      purpose,
      method: method.toUpperCase(),
      bodyHash: keccak256(toBytes(body)),
      network: ARC_CAIP2,
      payTo: payTo as `0x${string}`,
      nonce,
      issuedAt: BigInt(issuedAt),
      expiresAt: BigInt(expiresAt),
    },
  });
  const envelope = {
    version: 1,
    signature,
    network: ARC_CAIP2,
    payTo,
    nonce,
    issuedAt,
    expiresAt,
  };
  return Buffer.from(JSON.stringify(envelope)).toString("base64url");
}

type SettleJson = {
  success?: boolean;
  transaction?: string;
  errorReason?: string;
  amount?: string;
  payer?: string;
  extensions?: {
    "settlement-status"?: { status?: string; paymentId?: string };
  };
};

async function facilitator(path: string, purpose: "settle" | "status", method: string, body: string) {
  const proof = await sellerProof(purpose, method, body);
  const response = await fetch(`${FACILITATOR_BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      "Facilitator-Seller-Proof": proof,
    },
    body: method === "GET" ? undefined : body,
  });
  const text = await response.text();
  let json: SettleJson = {};
  try {
    json = JSON.parse(text) as SettleJson;
  } catch {
    json = {};
  }
  if (!response.ok) {
    throw new Error(text.slice(0, 500) || `Facilitator ${response.status}`);
  }
  return json;
}

export async function settleExact(auth: SignedAuthorization, resourceUrl: string) {
  const body = JSON.stringify(buildSettleBody(auth, resourceUrl));
  let json = await facilitator("/settle", "settle", "POST", body);
  for (let i = 0; i < 8 && json.success !== true; i++) {
    const paymentId = json.extensions?.["settlement-status"]?.paymentId;
    if (!paymentId) break;
    if (json.errorReason && json.errorReason !== "settlement_pending") {
      throw new Error(json.errorReason);
    }
    await new Promise((r) => setTimeout(r, 1500));
    json = await facilitator(`/status/${paymentId}`, "status", "GET", "");
  }
  if (json.success !== true || !json.transaction) {
    throw new Error(json.errorReason || "The USDC payment did not settle.");
  }
  return {
    tx: json.transaction,
    amount: json.amount ?? DESK_PRICE.toString(),
    payer: json.payer ?? auth.from,
    payTo: auth.to,
  };
}

export function deskReport(tx: string) {
  return {
    desk: "bloxkz",
    note: "Paid desk note for this run.",
    arcTx: tx,
  };
}
