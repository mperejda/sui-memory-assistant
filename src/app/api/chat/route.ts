/**
 * app/api/chat/route.ts
 *
 * Core agent loop:
 *  1. recall() — pull relevant memories from Walrus before calling the LLM
 *  2. Call Claude with memory-enriched system prompt
 *  3. remember() — persist the exchange back to Walrus via MemWal
 *
 * Uses the plain MemWal client (not withMemWal middleware) so the logic
 * is explicit and easy to understand for a POC.
 */
import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { getMemWalClient } from "@/lib/memwal";
import type { ChatApiRequest, ChatApiResponse, ChatMessage } from "@/lib/types";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const body: ChatApiRequest = await req.json();
    const { messages, userId = "default-user" } = body;

    if (!messages?.length) {
      return NextResponse.json({ error: "messages required" }, { status: 400 });
    }

    const userMessage = messages[messages.length - 1];
    if (userMessage.role !== "user") {
      return NextResponse.json({ error: "last message must be from user" }, { status: 400 });
    }

    // ── Step 1: Recall relevant memories from Walrus ──────────────────────
    const memwal = getMemWalClient(userId);
    let memoriesUsed = 0;
    let memoryContext = "";

    try {
      const recalled = await memwal.recall(userMessage.content);
      if (recalled.results?.length) {
        memoriesUsed = recalled.results.length;
        memoryContext = recalled.results
          .map((r: { text: string }) => `• ${r.text}`)
          .join("\n");
      }
    } catch (err) {
      // Memory recall is non-fatal — the agent still responds without it
      console.warn("[MemWal] recall failed, continuing without memory:", err);
    }

    // ── Step 2: Build system prompt with injected memory ──────────────────
    const systemPrompt = [
      "You are a helpful personal assistant with long-term memory backed by Walrus decentralised storage on the Sui blockchain.",
      "",
      "Your capabilities:",
      "- You remember facts, preferences, and context from previous conversations",
      "- You personalise responses based on what you know about this user",
      "- When you learn something new and important about the user, mention it naturally",
      "",
      memoryContext
        ? `What you remember about this user:\n${memoryContext}`
        : "This appears to be the start of your relationship with this user. Learn about them!",
    ].join("\n");

    // Build conversation history for the LLM (all prior messages)
    const conversationHistory = messages.slice(0, -1).map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));

    // ── Step 3: Call Claude ────────────────────────────────────────────────
    const response = await anthropic.messages.create({
      model: "claude-opus-4-7",
      max_tokens: 16000,
      system: systemPrompt,
      messages: [
        ...conversationHistory,
        { role: "user", content: userMessage.content },
      ],
    });

    const replyText =
      response.content[0].type === "text" ? response.content[0].text : "";

    // ── Step 4: Remember this exchange back to Walrus via MemWal ──────────
    try {
      await memwal.remember(
        `[${new Date().toISOString()}] User: "${userMessage.content}" | Assistant: "${replyText.slice(0, 300)}"`
      );
    } catch (err) {
      console.warn("[MemWal] remember failed, exchange not persisted:", err);
    }

    const assistantMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: replyText,
      timestamp: Date.now(),
    };

    return NextResponse.json<ChatApiResponse>({
      message: assistantMessage,
      memoriesUsed,
    });
  } catch (err) {
    console.error("[/api/chat]", err);
    return NextResponse.json(
      { error: "Internal server error", detail: String(err) },
      { status: 500 }
    );
  }
}
