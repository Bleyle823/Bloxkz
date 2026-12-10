import { SessionKey } from "@mysten/seal";
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import {
  addEncryptedEntryFromBytes,
  addEntryFromBytes,
  buildPublisherSealId,
  createCollection,
  createPublication,
  DefaultSealAdapter,
  DefaultWalrusWriteAdapter,
  HttpAggregatorReadAdapter,
  KeypairAdapter,
  morseConfig,
  randomSealNonce,
  RpcPublicationReader,
  StorageMode,
  type Entry,
} from "@arcadiasystems/morse-sdk";

const EPOCHS = 12;

function network() {
  return process.env.MORSE_NETWORK === "mainnet" ? "mainnet" : "testnet";
}

function keypair() {
  const key = process.env.MORSE_PRIVATE_KEY?.trim();
  if (!key) throw new Error("Set MORSE_PRIVATE_KEY to a suiprivkey1... testnet key.");
  return Ed25519Keypair.fromSecretKey(key);
}

function clients() {
  const net = network();
  const config = morseConfig({ network: net });
  const client = new SuiGrpcClient({ network: net, baseUrl: config.rpcUrl });
  const signer = keypair();
  const adapter = new KeypairAdapter(signer, client);
  const walrus = DefaultWalrusWriteAdapter.fromConfig({ network: net, suiClient: client }, signer);
  const reader = RpcPublicationReader.fromMorseConfig(config, client);
  const blobs = HttpAggregatorReadAdapter.fromMorseConfig(config, client);
  return { config, client, signer, adapter, walrus, reader, blobs, net };
}

export function morseIds() {
  const publicationId = process.env.MORSE_PUBLICATION?.trim() ?? "";
  const publisherCapId = process.env.MORSE_PUBLISHER_CAP?.trim() ?? "";
  if (!publicationId || !publisherCapId) {
    throw new Error("Run npm run setup:morse and set MORSE_PUBLICATION and MORSE_PUBLISHER_CAP.");
  }
  return { publicationId, publisherCapId };
}

export function morseReady() {
  return Boolean(
    process.env.MORSE_PRIVATE_KEY?.trim() &&
      process.env.MORSE_PUBLICATION?.trim() &&
      process.env.MORSE_PUBLISHER_CAP?.trim(),
  );
}

export async function ensurePublication(name: string) {
  const { adapter, config } = clients();
  const created = await createPublication(adapter, config, {
    name,
    slug: `bloxkz-${Date.now()}`,
  });
  await createCollection(adapter, config, {
    publicationId: created.publicationId,
    publisherCapId: created.publisherCapId,
    name: "memory",
    storageMode: StorageMode.Blob,
  });
  await createCollection(adapter, config, {
    publicationId: created.publicationId,
    publisherCapId: created.publisherCapId,
    name: "workflows",
    storageMode: StorageMode.Blob,
  });
  return created;
}

export async function publishJson(collection: "memory" | "workflows", entryName: string, value: unknown) {
  const { adapter, config, walrus } = clients();
  const ids = morseIds();
  const bytes = new TextEncoder().encode(JSON.stringify(value, null, 2));
  return addEntryFromBytes(adapter, config, {
    walrus,
    publicationId: ids.publicationId as never,
    publisherCapId: ids.publisherCapId as never,
    collectionName: collection,
    name: entryName,
    bytes,
    contentType: "application/json",
    upload: { epochs: EPOCHS, deletable: false },
  });
}

export async function readEntry(collection: string, entryId: number) {
  const { reader, blobs } = clients();
  const ids = morseIds();
  const entry = await reader.getEntry(ids.publicationId as never, collection, entryId);
  const revision = headRevision(entry);
  const bytes = await blobs.readBlobRef(revision.blobRef);
  return { entry, revision, text: new TextDecoder().decode(bytes), bytes };
}

function headRevision(entry: Entry) {
  const id = entry.publicHead ?? entry.revisions.length - 1;
  const revision = entry.revisions[id];
  if (!revision) throw new Error(`Entry ${entry.id} has no revision to read.`);
  return revision;
}

export async function publishSealNote(plaintext: string) {
  if (network() !== "testnet") {
    throw new Error("Seal notes stay on testnet. Mainnet Seal needs commercial key servers.");
  }
  const { adapter, config, walrus, client, signer } = clients();
  const ids = morseIds();
  const seal = DefaultSealAdapter.fromMorseConfig(config, {}, client);
  const sealId = buildPublisherSealId(ids.publicationId as never, randomSealNonce());
  const added = await addEncryptedEntryFromBytes(adapter, config, {
    walrus,
    seal,
    publicationId: ids.publicationId as never,
    publisherCapId: ids.publisherCapId as never,
    collectionName: "memory",
    name: "private-note",
    plaintext: new TextEncoder().encode(plaintext),
    contentType: "text/plain",
    sealId,
    upload: { epochs: EPOCHS, deletable: false },
  });
  return { ...added, sealIdHex: Buffer.from(sealId).toString("hex"), signerAddress: signer.toSuiAddress() };
}

export async function readSeal(entryId: number, asTeam: boolean) {
  const { reader, blobs, config, client, signer } = clients();
  const ids = morseIds();
  const entry = await reader.getEntry(ids.publicationId as never, "memory", entryId);
  const revision = headRevision(entry);
  const bytes = await blobs.readBlobRef(revision.blobRef);
  if (!asTeam) {
    return {
      readable: false as const,
      bytes: bytes.length,
      preview: Buffer.from(bytes.subarray(0, 24)).toString("base64"),
    };
  }
  if (!revision.sealId) throw new Error("That entry is not a Seal note.");
  const seal = DefaultSealAdapter.fromMorseConfig(config, {}, client);
  const sessionKey = await SessionKey.create({
    address: signer.toSuiAddress(),
    packageId: config.originalPackageId ?? config.packageId,
    ttlMin: 10,
    signer,
    suiClient: client,
  });
  const plain = await seal.decrypt(bytes, {
    sessionKey,
    sealId: revision.sealId,
    publisherCapId: ids.publisherCapId as never,
  });
  return { readable: true as const, text: new TextDecoder().decode(plain) };
}
