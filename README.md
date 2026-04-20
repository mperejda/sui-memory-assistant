# MemWal Persistent Assistant

A personal AI assistant with long-term memory backed by [MemWal](https://github.com/MystenLabs/MemWal) — Walrus decentralised storage + Sui blockchain ownership.

## How it works

```
User message
    │
    ▼
memwal.recall(message)        ← semantic search over past memories on Walrus
    │
    ▼
Claude (claude-sonnet-4-5)    ← LLM call with memory injected into system prompt
    │
    ▼
memwal.remember(exchange)     ← persist the conversation back to Walrus
    │
    ▼
Response to user
```

Memory is stored as encrypted blobs on **Walrus** (decentralised storage) and the ownership/access model is managed by **Sui** smart contracts — all handled transparently by the MemWal SDK.

## Prerequisites

- Node.js 18+
- A MemWal account (testnet is free)
- An Anthropic API key

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Get MemWal credentials

Generate a MemWal account on testnet:

```
https://staging.memwal.ai
```

This gives you:
- `MEMWAL_ACCOUNT_ID` — your Sui object ID (the MemWalAccount on-chain)
- `MEMWAL_KEY` — your Ed25519 private key in hex

### 3. Configure environment

```bash
cp .env.local.example .env.local
```

Fill in `.env.local`:

```env
MEMWAL_KEY=<your-ed25519-hex-key>
MEMWAL_ACCOUNT_ID=<your-sui-object-id>
MEMWAL_RELAYER_URL=https://relayer.staging.memwal.ai
ANTHROPIC_API_KEY=sk-ant-...
```

### 4. Verify everything works

First make sure the wallet address associated with you CLI has some Wal in it.
You can check the balance by executing sui client balance in the the CLI

```bash
npm run verify
```

This script:
1. Checks all env vars are set
2. Imports the MemWal SDK
3. Creates a client and hits the relayer health endpoint
4. Writes a test memory via `remember()`
5. Reads it back via `recall()`

### 5. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Project structure

```
src/
├── app/
│   ├── api/
│   │   ├── chat/route.ts      # Core agent loop — recall → LLM → remember
│   │   └── health/route.ts    # MemWal health endpoint
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx               # Chat UI
└── lib/
    ├── memwal.ts              # MemWal client singleton factory
    └── types.ts               # Shared TypeScript types
scripts/
└── verify.mjs                 # Standalone verification script
```

## MemWal SDK entry points

| Import | When to use |
|---|---|
| `@mysten-incubation/memwal` | Default — relayer handles embeddings, SEAL, storage |
| `@mysten-incubation/memwal/manual` | Client-managed embeddings + local SEAL ops |
| `@mysten-incubation/memwal/ai` | Vercel AI SDK middleware (`withMemWal`) |

This POC uses the default `MemWal` client. See `src/lib/memwal.ts`.

## Switching to mainnet

Change your `.env.local`:

```env
MEMWAL_RELAYER_URL=https://relayer.memwal.ai
MEMWAL_ACCOUNT_ID=<mainnet-account-id>
MEMWAL_KEY=<mainnet-key>
```

And create your account at `https://memwal.ai` instead of `staging.memwal.ai`.

## Demo script (before/after memory)

Open two tabs — one in a private window (fresh session):

**Tab A — fresh session:**
```
You: My name is Alex and I work on Sui
Assistant: Nice to meet you, Alex! ...

[Refresh page — new session ID]
You: Do you know my name?
Assistant: I don't have information about... ← no memory
```

**Tab B — MemWal session:**
```
You: My name is Alex and I work on Sui
Assistant: Nice to meet you, Alex! ...  [memory written to Walrus]

[Refresh or open a new tab]
You: Do you know my name?
Assistant: Yes! You're Alex, and you work on Sui. ← recalled from Walrus
```

## Resources

- [MemWal GitHub](https://github.com/MystenLabs/MemWal)
- [MemWal quick-start](https://github.com/MystenLabs/MemWal/blob/dev/docs/sdk/quick-start.md)
- [Walrus docs](https://docs.wal.app)
- [Sui docs](https://docs.sui.io)
