"use client";

import { useEffect, useState } from "react";
import { createPublicClient, createWalletClient, custom, erc20Abi, http, parseUnits } from "viem";
import { arcTestnet, arcTxUrl, suiTxUrl, USDC_ADDRESS, USDC_DECIMALS, walrusBlobUrl } from "@/lib/arc/constants";
import type { ChainSnapshot } from "@/lib/workspace/types";

type Done = { entryId: number; blobId: string; digest: string; arcTx: string };

type EthereumProvider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
};

function ethereum(): EthereumProvider | null {
  const candidate = (window as Window & { ethereum?: EthereumProvider }).ethereum;
  return candidate ?? null;
}

async function copy(value: string) {
  await navigator.clipboard.writeText(value);
}

export function DeskPane({ chain, onChanged }: { chain: ChainSnapshot; onChanged: () => Promise<void> }) {
  const [account, setAccount] = useState("");
  const [amount, setAmount] = useState("1");
  const [cap, setCap] = useState(chain.cap);
  const [capDirty, setCapDirty] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [needsPay, setNeedsPay] = useState(false);
  const [done, setDone] = useState<Done | null>(chain.latest);
  const [proof, setProof] = useState("");
  const [sealText, setSealText] = useState("");

  useEffect(() => {
    if (!capDirty) setCap(chain.cap);
  }, [chain.cap, capDirty]);

  useEffect(() => {
    if (chain.latest) setDone(chain.latest);
  }, [chain.latest]);

  async function connect() {
    const provider = ethereum();
    if (!provider) {
      setError("Install a browser wallet, then add Arc testnet.");
      return;
    }
    setError("");
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [{
        chainId: "0x4cef52",
        chainName: "Arc Testnet",
        nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
        rpcUrls: ["https://rpc.testnet.arc.io"],
        blockExplorerUrls: ["https://explorer.testnet.arc.io"],
      }],
    }).catch(() => undefined);
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x4cef52" }] });
    const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
    setAccount(accounts[0] ?? "");
  }

  async function fund() {
    const provider = ethereum();
    if (!provider || !account || !chain.agent) return;
    setBusy("fund");
    setError("");
    try {
      const wallet = createWalletClient({ chain: arcTestnet, transport: custom(provider) });
      const hash = await wallet.writeContract({
        address: USDC_ADDRESS,
        abi: erc20Abi,
        functionName: "transfer",
        args: [chain.agent as `0x${string}`, parseUnits(amount, USDC_DECIMALS)],
        account: account as `0x${string}`,
      });
      const client = createPublicClient({ chain: arcTestnet, transport: http() });
      await client.waitForTransactionReceipt({ hash });
      await onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Transfer failed.");
    } finally {
      setBusy("");
    }
  }

  async function saveCap() {
    setBusy("cap");
    setError("");
    const response = await fetch("/api/cap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usdc: cap }),
    });
    const json = (await response.json()) as { error?: string };
    if (!response.ok) setError(json.error ?? "Could not save the cap.");
    else {
      setCapDirty(false);
      await onChanged();
    }
    setBusy("");
  }

  async function run(approve: boolean) {
    setBusy("run");
    setError("");
    setProof("");
    const response = await fetch("/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approve }),
    });
    const json = (await response.json()) as {
      status?: "needs-approval" | "cancelled" | "done";
      error?: string;
      entryId?: number;
      blobId?: string;
      digest?: string;
      arcTx?: string;
    };
    if (!response.ok) setError(json.error ?? "The run failed.");
    else if (json.status === "needs-approval") setNeedsPay(true);
    else if (json.status === "cancelled") setNeedsPay(false);
    else if (json.status === "done" && json.entryId !== undefined && json.blobId && json.digest && json.arcTx) {
      setNeedsPay(false);
      setDone({ entryId: json.entryId, blobId: json.blobId, digest: json.digest, arcTx: json.arcTx });
      await onChanged();
    }
    setBusy("");
  }

  async function prove() {
    if (!done) return;
    setBusy("prove");
    setError("");
    const response = await fetch("/api/prove", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entryId: done.entryId }),
    });
    const json = (await response.json()) as { matches?: boolean; error?: string; arcTx?: string };
    if (!response.ok) setError(json.error ?? "Read-back failed.");
    else setProof(json.matches ? `The blob names ${json.arcTx}.` : "The blob and the Arc transaction do not match.");
    setBusy("");
  }

  async function openSeal(asTeam: boolean) {
    setBusy("seal");
    setError("");
    const response = await fetch(`/api/seal?as=${asTeam ? "team" : "public"}`);
    const json = (await response.json()) as { error?: string; readable?: boolean; text?: string; preview?: string };
    if (!response.ok) setError(json.error ?? "Seal read failed.");
    else if (json.readable) setSealText(json.text ?? "");
    else setSealText(`Public read is ciphertext (${json.preview ?? ""}…).`);
    setBusy("");
  }

  return (
    <div className="desk">
      <h2>Desk</h2>
      <p className="lede">Fund the agent, set the cap, and settle the same 0.01 USDC step from here. The chat can do that too.</p>
      <div className="grid">
        <section className="card">
          <h3>Wallets</h3>
          <div className="kv">
            <div><span>Agent</span><div className="mono">{chain.agent ?? "Set ARC_AGENT_PRIVATE_KEY"}</div></div>
            <div><span>Agent USDC</span><div>{chain.agentUsdc ?? "—"}</div></div>
            <div><span>Desk</span><div className="mono">{chain.seller ?? "Set ARC_SELLER_PRIVATE_KEY"}</div></div>
            <div><span>Desk USDC</span><div>{chain.sellerUsdc ?? "—"}</div></div>
          </div>
          {chain.balanceError ? <p className="bad">{chain.balanceError}</p> : null}
          <div className="row">
            <button className="ghost" onClick={() => void connect()} type="button">Connect wallet</button>
            <span className="mono">{account ? `${account.slice(0, 6)}…${account.slice(-4)}` : "Not connected"}</span>
          </div>
          <div className="row">
            <label>USDC to send
              <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" />
            </label>
            <button disabled={busy !== "" || !account || !chain.agent} onClick={() => void fund()} type="button">
              {busy === "fund" ? "Sending…" : "Send to agent"}
            </button>
          </div>
        </section>
        <section className="card">
          <h3>Run</h3>
          <p>One call costs {chain.price} USDC. The cap is {chain.cap} USDC.</p>
          <div className="row">
            <label>Cap
              <input
                value={cap}
                onChange={(event) => {
                  setCapDirty(true);
                  setCap(event.target.value);
                }}
                inputMode="decimal"
              />
            </label>
            <button className="ghost" disabled={busy !== ""} onClick={() => void saveCap()} type="button">Save cap</button>
            <button disabled={busy !== "" || !chain.morseReady} onClick={() => void run(false)} type="button">
              {busy === "run" ? "Running…" : "Run"}
            </button>
          </div>
          {!chain.morseReady ? <p>Run npm run setup:morse, then put the printed ids in .env.local.</p> : null}
          {needsPay ? (
            <div className="row">
              <p>This payment is over the cap.</p>
              <button disabled={busy !== ""} onClick={() => void run(true)} type="button">Pay</button>
              <button className="ghost" disabled={busy !== ""} onClick={() => setNeedsPay(false)} type="button">Don&apos;t</button>
            </div>
          ) : null}
        </section>
        <section className="card">
          <h3>Receipt</h3>
          {done ? (
            <div className="kv">
              <div><span>Morse entry</span><div className="mono">workflows / {done.entryId}</div></div>
              <div><span>Walrus blob</span><div className="mono"><a href={walrusBlobUrl(done.blobId)}>{done.blobId}</a></div></div>
              <div><span>Arc tx</span><div className="mono"><a href={arcTxUrl(done.arcTx)}>{done.arcTx}</a></div></div>
              <div><span>Sui digest</span><div className="mono"><a href={suiTxUrl(done.digest)}>{done.digest}</a></div></div>
            </div>
          ) : <p>No receipt yet.</p>}
          <div className="row">
            <button className="ghost" disabled={!done || busy !== ""} onClick={() => void prove()} type="button">Read it back</button>
            {proof ? <span className={proof.startsWith("The blob names") ? "ok" : "bad"}>{proof}</span> : null}
          </div>
        </section>
        <section className="card">
          <h3>Private note</h3>
          <p>Seal keeps one note for the team. A public read returns ciphertext.</p>
          <div className="row">
            <button className="ghost" disabled={busy !== ""} onClick={() => void openSeal(false)} type="button">Read as stranger</button>
            <button className="ghost" disabled={busy !== ""} onClick={() => void openSeal(true)} type="button">Read as team</button>
          </div>
          {sealText ? <p className="mono seal-text">{sealText}</p> : null}
        </section>
        <section className="card">
          <h3>Submission</h3>
          <p>
            Agents that spend money leave the proof in a chat log, and that log disappears with the server. Bloxkz pays USDC on Arc and writes the receipt to Walrus through Morse, with the Arc transaction inside the entry. Anyone can open the blob and match it to the explorer.
          </p>
          <div className="row">
            <button className="ghost" disabled={!done} onClick={() => void copy(String(done?.entryId ?? ""))} type="button">Copy entry id</button>
            <button className="ghost" disabled={!done} onClick={() => void copy(done?.blobId ?? "")} type="button">Copy blob id</button>
            <button className="ghost" disabled={!done} onClick={() => void copy(done?.arcTx ?? "")} type="button">Copy Arc tx</button>
          </div>
          {chain.welcome ? <p className="welcome">Welcome memory entry {chain.welcome.entryId} is already on Walrus.</p> : null}
        </section>
      </div>
      {error ? <p className="bad desk-error">{error}</p> : null}
      <p className="fine">Testnet USDC has no dollar value. Walrus testnet can wipe stored blobs on a network reset.</p>
    </div>
  );
}
