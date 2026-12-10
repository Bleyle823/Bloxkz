export async function phrase(fallback: string, userText: string): Promise<string> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return fallback;
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
        max_tokens: 180,
        messages: [
          {
            role: "system",
            content:
              "You are Kz, the lead in Bloxkz. The team pays USDC on Arc testnet and files receipts on Walrus through Morse. Never claim a payment, blob id, or transaction hash. Keep the reply under 70 words.",
          },
          { role: "user", content: userText },
        ],
      }),
    });
    if (!response.ok) return fallback;
    const json = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const text = json.choices?.[0]?.message?.content?.trim() ?? "";
    if (!text) return fallback;
    const hash = text.match(/0x[a-fA-F0-9]{16,}/)?.[0];
    if (hash && !userText.includes(hash)) return fallback;
    return text.slice(0, 600);
  } catch {
    return fallback;
  }
}
