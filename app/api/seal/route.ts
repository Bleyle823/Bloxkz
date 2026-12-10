import { NextResponse } from "next/server";
import { readSeal } from "@/lib/morse/store";
import { readIndex } from "@/lib/store/files";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(request: Request) {
  const asTeam = new URL(request.url).searchParams.get("as") === "team";
  const seal = readIndex().seal;
  const fromEnv = Number(process.env.MORSE_SEAL_ENTRY);
  const entryId = seal?.entryId ?? (Number.isInteger(fromEnv) ? fromEnv : null);
  if (entryId === null) {
    return NextResponse.json({ error: "No Seal note yet. Run npm run setup:morse." }, { status: 404 });
  }
  try {
    const result = await readSeal(entryId, asTeam);
    return NextResponse.json({ entryId, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Seal read failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
