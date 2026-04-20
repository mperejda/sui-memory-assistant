/**
 * lib/memwal.ts
 *
 * Singleton factory for the MemWal client.
 * One client per user namespace — keeps memory isolated between users.
 *
 * SDK docs: https://github.com/MystenLabs/MemWal/blob/dev/docs/sdk/quick-start.md
 */
import { MemWal } from "@mysten-incubation/memwal";

function requireEnv(name: string): string {
  const val = process.env[name];
  if (!val) throw new Error(`Missing env var: ${name}`);
  return val;
}

// Cache clients per namespace so we don't re-initialise on every request
const clientCache = new Map<string, MemWal>();

export function getMemWalClient(namespace: string = "default"): MemWal {
  if (clientCache.has(namespace)) return clientCache.get(namespace)!;

  const client = MemWal.create({
    key: requireEnv("MEMWAL_KEY"),
    accountId: requireEnv("MEMWAL_ACCOUNT_ID"),
    serverUrl: process.env.MEMWAL_RELAYER_URL ?? "https://relayer.staging.memwal.ai",
    namespace,
  });

  clientCache.set(namespace, client);
  return client;
}
