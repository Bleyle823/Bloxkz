import { existsSync, readFileSync } from "node:fs";
import { publishJson, publishSealNote, ensurePublication } from "../lib/morse/store";
import { writeIndex, readIndex } from "../lib/store/files";

function loadEnv(file: string) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^"|"$/g, "");
  }
}

loadEnv(".env.local");
loadEnv(".env");

async function main() {
  if (!process.env.MORSE_PUBLICATION || !process.env.MORSE_PUBLISHER_CAP) {
    const created = await ensurePublication("Bloxkz");
    console.log("Add these to .env.local:");
    console.log(`MORSE_PUBLICATION=${created.publicationId}`);
    console.log(`MORSE_PUBLISHER_CAP=${created.publisherCapId}`);
    process.env.MORSE_PUBLICATION = created.publicationId;
    process.env.MORSE_PUBLISHER_CAP = created.publisherCapId;
  }

  const welcome = await publishJson("memory", "welcome", {
    kind: "memory",
    text: "Bloxkz remembers this note. The next run pays on Arc and files a receipt that names this entry.",
  });
  console.log(`MORSE_WELCOME_ENTRY=${welcome.entryId}`);
  console.log(`Welcome blob ${welcome.blobId}`);
  console.log(`Welcome digest ${welcome.digest}`);

  let seal: { entryId: number; blobId: string; digest: string; sealIdHex: string } | null = null;
  try {
    const note = await publishSealNote(
      "The team keeps this note. A public reader only sees ciphertext.",
    );
    seal = {
      entryId: note.entryId,
      blobId: note.blobId,
      digest: note.digest,
      sealIdHex: note.sealIdHex,
    };
    console.log(`MORSE_SEAL_ENTRY=${note.entryId}`);
  } catch (error) {
    console.warn(`Seal note was not written: ${error instanceof Error ? error.message : error}`);
  }

  const index = readIndex();
  writeIndex({
    ...index,
    welcome: { entryId: welcome.entryId, blobId: welcome.blobId, digest: welcome.digest },
    seal: seal ?? index.seal,
  });
  console.log("Wrote data/morse-index.json");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
