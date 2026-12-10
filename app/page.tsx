"use client";

import { useCallback, useEffect, useState } from "react";
import { createPublicClient, createWalletClient, custom, erc20Abi, http, parseUnits } from "viem";
import { arcTestnet, arcTxUrl, suiTxUrl, USDC_ADDRESS, USDC_DECIMALS, walrusBlobUrl } from "@/lib/arc/constants";

type State = {
  agent: string | null;
  seller: string | null;
  agentUsdc: string | null;
  sellerUsdc: string | null;
  balanceError: string | null;
  cap: string;
  price: string;
  morseReady: boolean;
  welcome: { entryId: number; blobId: string; digest: string } | null;
  seal: { entryId: number; blobId: string } | null;
  latest: { entryId: number; blobId: string; digest: string; arcTx: string } | null;
};

type Done = {
  status: "done";
  entryId: number;
  blobId: string;
  digest: string;
  arcTx: string;
};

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

export default function HomePage() {
  const [state, setState] = useState<State | null>(null);
  const [account, setAccount] = useState<string>("");
  const [amount, setAmount] = useState("1");
  const [cap, setCap] = useState("1");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [needsPay, setNeedsPay] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [proof, setProof] = useState("");
  const [sealText, setSealText] = useState("");

  const refresh = useCallback(async () => {
    const response = await fetch("/api/state");
    const json = (await response.json()) as State;
    setState(json);
    setCap(json.cap);
    if (json.latest) {
      setDone({
        status: "done",
        entryId: json.latest.entryId,
        blobId: json.latest.blobId,
        digest: json.latest.digest,
        arcTx: json.latest.arcTx,
      });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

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
    if (!provider || !account || !state?.agent) return;
    setBusy("fund");
    setError("");
    try {
      const wallet = createWalletClient({ chain: arcTestnet, transport: custom(provider) });
      const hash = await wallet.writeContract({
        address: USDC_ADDRESS,
        abi: erc20Abi,
        functionName: "transfer",
        args: [state.agent as `0x${string}`, parseUnits(amount, USDC_DECIMALS)],
        account: account as `0x${string}`,
      });
      const client = createPublicClient({ chain: arcTestnet, transport: http() });
      await client.waitForTransactionReceipt({ hash });
      await refresh();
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
    const json = (await response.json()) as { error?: string; cap?: string };
    if (!response.ok) setError(json.error ?? "Could not save the cap.");
    else await refresh();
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
      setDone({
        status: "done",
        entryId: json.entryId,
        blobId: json.blobId,
        digest: json.digest,
        arcTx: json.arcTx,
      });
      await refresh();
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

  const receipt = done;
  return (
    <main>
      <h1>Bloxkz</h1>
      <p className="lede">
        Fund the agent with USDC on Arc. It reads the note it kept, pays for the step, and files a receipt on Walrus that names the Arc transaction.
      </p>

      <div className="grid">
        <section className="card">
          <h2>Wallets</h2>
          <div className="kv">
            <div><span>Agent</span><div className="mono">{state?.agent ?? "Set ARC_AGENT_PRIVATE_KEY"}</div></div>
            <div><span>Agent USDC</span><div>{state?.agentUsdc ?? "—"}</div></div>
            <div><span>Desk</span><div className="mono">{state?.seller ?? "Set ARC_SELLER_PRIVATE_KEY"}</div></div>
            <div><span>Desk USDC</span><div>{state?.sellerUsdc ?? "—"}</div></div>
          </div>
          {state?.balanceError ? <p className="bad">{state.balanceError}</p> : null}
          <div className="row" style={{ marginTop: 14 }}>
            <button className="ghost" onClick={() => void connect()} type="button">Connect wallet</button>
            <span className="mono">{account ? `${account.slice(0, 6)}…${account.slice(-4)}` : "Not connected"}</span>
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <label>USDC to send
              <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" />
            </label>
            <button disabled={busy !== "" || !account || !state?.agent} onClick={() => void fund()} type="button">
              {busy === "fund" ? "Sending…" : "Send to agent"}
            </button>
          </div>
        </section>

        <section className="card">
          <h2>Run</h2>
          <p>One call costs {state?.price ?? "0.01"} USDC. The cap is {state?.cap ?? cap} USDC.</p>
          <div className="row" style={{ marginTop: 12 }}>
            <label>Cap
              <input value={cap} onChange={(event) => setCap(event.target.value)} inputMode="decimal" />
            </label>
            <button className="ghost" disabled={busy !== ""} onClick={() => void saveCap()} type="button">Save cap</button>
            <button disabled={busy !== "" || !state?.morseReady} onClick={() => void run(false)} type="button">
              {busy === "run" ? "Running…" : "Run"}
            </button>
          </div>
          {!state?.morseReady ? <p>Run npm run setup:morse, then put the printed ids in .env.local.</p> : null}
          {needsPay ? (
            <div className="row" style={{ marginTop: 12 }}>
              <p>This payment is over the cap.</p>
              <button disabled={busy !== ""} onClick={() => void run(true)} type="button">Pay</button>
              <button className="ghost" disabled={busy !== ""} onClick={() => setNeedsPay(false)} type="button">Don&apos;t</button>
            </div>
          ) : null}
        </section>

        <section className="card">
          <h2>Receipt</h2>
          {receipt ? (
            <div className="kv">
              <div><span>Morse entry</span><div className="mono">workflows / {receipt.entryId}</div></div>
              <div><span>Walrus blob</span><div className="mono"><a href={walrusBlobUrl(receipt.blobId)}>{receipt.blobId}</a></div></div>
              <div><span>Arc tx</span><div className="mono"><a href={arcTxUrl(receipt.arcTx)}>{receipt.arcTx}</a></div></div>
              <div><span>Sui digest</span><div className="mono"><a href={suiTxUrl(receipt.digest)}>{receipt.digest}</a></div></div>
            </div>
          ) : <p>No receipt yet.</p>}
          <div className="row" style={{ marginTop: 14 }}>
            <button className="ghost" disabled={!receipt || busy !== ""} onClick={() => void prove()} type="button">Read it back</button>
            {proof ? <span className={proof.startsWith("The blob names") ? "ok" : "bad"}>{proof}</span> : null}
          </div>
        </section>

        <section className="card">
          <h2>Private note</h2>
          <p>Seal keeps one note for the team. A public read returns ciphertext.</p>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="ghost" disabled={busy !== ""} onClick={() => void openSeal(false)} type="button">Read as stranger</button>
            <button className="ghost" disabled={busy !== ""} onClick={() => void openSeal(true)} type="button">Read as team</button>
          </div>
          {sealText ? <p className="mono" style={{ marginTop: 12 }}>{sealText}</p> : null}
        </section>

        <section className="card">
          <h2>Submission</h2>
          <p>
            Agents that spend money leave the proof in a chat log, and that log disappears with the server. Bloxkz pays USDC on Arc and writes the receipt to Walrus through Morse, with the Arc transaction inside the entry. Anyone can open the blob and match it to the explorer.
          </p>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="ghost" disabled={!receipt} onClick={() => void copy(String(receipt?.entryId ?? ""))} type="button">Copy entry id</button>
            <button className="ghost" disabled={!receipt} onClick={() => void copy(receipt?.blobId ?? "")} type="button">Copy blob id</button>
            <button className="ghost" disabled={!receipt} onClick={() => void copy(receipt?.arcTx ?? "")} type="button">Copy Arc tx</button>
          </div>
          {state?.welcome ? (
            <p style={{ marginTop: 12 }}>Welcome memory entry {state.welcome.entryId} is already on Walrus.</p>
          ) : null}
        </section>
      </div>
      {error ? <p className="bad" style={{ marginTop: 16 }}>{error}</p> : null}
      <p style={{ marginTop: 18 }}>Testnet USDC has no dollar value. Walrus testnet can wipe stored blobs on a network reset.</p>
    </main>
  );
}
