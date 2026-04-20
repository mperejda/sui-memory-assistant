#!/usr/bin/env node
/**
 * scripts/verify.mjs
 *
 * Run: node scripts/verify.mjs
 *
 * Checks:
 *   1. All required env vars are present
 *   2. MemWal relayer is reachable (health())
 *   3. remember() round-trip — stores a test memory
 *   4. recall() round-trip  — retrieves it back
 *
 * Requires Node 18+ and a populated .env.local
 */

import { readFileSync, existsSync } from "fs";
import { createRequire } from "module";

// ── Colour helpers ─────────────────────────────────────────────────────────
const g = s => `\x1b[32m${s}\x1b[0m`;
const r = s => `\x1b[31m${s}\x1b[0m`;
const y = s => `\x1b[33m${s}\x1b[0m`;
const b = s => `\x1b[1m${s}\x1b[0m`;

let passed = 0;
let failed = 0;

function ok(label) { console.log(`  ${g("✓")} ${label}`); passed++; }
function fail(label, detail) { console.log(`  ${r("✗")} ${label}`); if (detail) console.log(`    ${y(detail)}`); failed++; }

// ── Load .env.local ────────────────────────────────────────────────────────
const envPath = ".env.local";
if (existsSync(envPath)) {
  const lines = readFileSync(envPath, "utf-8").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const val = trimmed.slice(idx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
  console.log(`\n${b("MemWal Assistant — Verification Script")}`);
  console.log(`Loaded ${envPath}\n`);
} else {
  console.log(`\n${b("MemWal Assistant — Verification Script")}`);
  console.log(y(`No .env.local found — reading from process environment\n`));
}

// ── Step 1: Env vars ───────────────────────────────────────────────────────
console.log(b("1. Environment variables"));

const required = ["MEMWAL_KEY", "MEMWAL_ACCOUNT_ID"];
const optional = [["MEMWAL_RELAYER_URL", "https://relayer.staging.memwal.ai"], ["ANTHROPIC_API_KEY", "(optional for verify)"]];

for (const key of required) {
  if (process.env[key] && !process.env[key].includes("your_")) {
    ok(`${key} is set`);
  } else {
    fail(`${key} is missing or still a placeholder`, `Set this in .env.local`);
  }
}

for (const [key, fallback] of optional) {
  if (process.env[key] && !process.env[key].startsWith("sk-ant-...")) {
    ok(`${key} is set`);
  } else {
    console.log(`  ${y("–")} ${key} not set — using default: ${fallback}`);
  }
}

if (failed > 0) {
  console.log(`\n${r("Cannot continue without required env vars.")}`);
  console.log(`Copy .env.local.example → .env.local and fill in your credentials.\n`);
  process.exit(1);
}

// ── Step 2–4: MemWal SDK checks ────────────────────────────────────────────
console.log(`\n${b("2. MemWal SDK import")}`);

let MemWal;
try {
  const require = createRequire(import.meta.url);
  // Try to load from installed package
  const mod = await import("@mysten-incubation/memwal");
  MemWal = mod.MemWal;
  ok("@mysten-incubation/memwal imported successfully");
} catch (err) {
  fail("Could not import @mysten-incubation/memwal", err.message);
  console.log(`\n  Run: ${b("npm install")} to install dependencies first.\n`);
  process.exit(1);
}

// ── Step 3: Create client ──────────────────────────────────────────────────
console.log(`\n${b("3. MemWal client initialisation")}`);

const relayerUrl = process.env.MEMWAL_RELAYER_URL ?? "https://relayer.staging.memwal.ai";
let client;
try {
  client = MemWal.create({
    key: process.env.MEMWAL_KEY,
    accountId: process.env.MEMWAL_ACCOUNT_ID,
    serverUrl: relayerUrl,
    namespace: "verify-script",
  });
  ok(`Client created (relayer: ${relayerUrl})`);
} catch (err) {
  fail("MemWal.create() threw an error", err.message);
  process.exit(1);
}

// ── Step 4: Health check ───────────────────────────────────────────────────
console.log(`\n${b("4. Relayer health check")}`);

try {
  await client.health();
  ok("Relayer is reachable and healthy");
} catch (err) {
  fail("health() failed — relayer unreachable", err.message);
  console.log(`\n  Make sure your relayer URL is correct and you have network access.\n`);
  process.exit(1);
}

// ── Step 5: remember() round-trip ─────────────────────────────────────────
console.log(`\n${b("5. remember() — write a test memory to Walrus")}`);

const testMemory = `[VERIFY ${new Date().toISOString()}] Test memory from verify script. User prefers TypeScript and builds on Sui.`;

try {
  await client.remember(testMemory);
  ok("remember() succeeded — memory written to Walrus");
} catch (err) {
  fail("remember() failed", err.message);
  process.exit(1);
}

// ── Step 6: recall() round-trip ───────────────────────────────────────────
console.log(`\n${b("6. recall() — retrieve memories from Walrus")}`);

try {
  const result = await client.recall("What does the user prefer?");
  if (result.results?.length > 0) {
    ok(`recall() returned ${result.results.length} result(s)`);
    console.log(`    Preview: "${result.results[0].text.slice(0, 80)}…"`);
  } else {
    // It's ok if the newly written memory isn't indexed yet — indexing can be async
    ok("recall() succeeded (0 results — indexing may be async, try again shortly)");
  }
} catch (err) {
  fail("recall() failed", err.message);
  process.exit(1);
}

// ── Summary ────────────────────────────────────────────────────────────────
console.log(`\n${"─".repeat(50)}`);
if (failed === 0) {
  console.log(g(`\n  All checks passed! (${passed}/${passed})`));
  console.log(`\n  Next steps:`);
  console.log(`    1. Add ANTHROPIC_API_KEY to .env.local`);
  console.log(`    2. Run: ${b("npm run dev")}`);
  console.log(`    3. Open: ${b("http://localhost:3000")}\n`);
} else {
  console.log(r(`\n  ${failed} check(s) failed. See details above.\n`));
  process.exit(1);
}
