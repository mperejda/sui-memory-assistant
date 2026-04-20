/**
 * app/api/health/route.ts
 *
 * Pings the MemWal relayer and reports status.
 * Useful for the verify script and the UI status indicator.
 */
import { NextResponse } from "next/server";
import { getMemWalClient } from "@/lib/memwal";
import type { HealthApiResponse } from "@/lib/types";

export async function GET() {
  let memwalOk = false;
  let error: string | undefined;

  try {
    const client = getMemWalClient("healthcheck");
    await client.health();
    memwalOk = true;
  } catch (err) {
    error = String(err);
  }

  return NextResponse.json<HealthApiResponse>(
    { ok: memwalOk, memwal: memwalOk, error },
    { status: memwalOk ? 200 : 503 }
  );
}
