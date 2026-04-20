"use client";

import { useState, useRef, useEffect } from "react";
import type { ChatMessage } from "@/lib/types";

// ── Helpers ────────────────────────────────────────────────────────────────

function generateId() {
  return Math.random().toString(36).slice(2);
}

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// ── Status indicator ───────────────────────────────────────────────────────

function StatusBadge({ status }: { status: "checking" | "ok" | "error" }) {
  const colours = {
    checking: "#f59e0b",
    ok: "#10b981",
    error: "#ef4444",
  } as const;
  const labels = { checking: "connecting…", ok: "MemWal connected", error: "MemWal unreachable" };
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-2)" }}>
      <span style={{ width: 7, height: 7, borderRadius: "50%", background: colours[status], display: "inline-block" }} />
      {labels[status]}
    </span>
  );
}

// ── Memory badge ───────────────────────────────────────────────────────────

function MemoryBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 4,
      fontSize: 11, padding: "2px 8px",
      background: "var(--accent-bg)", color: "var(--accent)",
      border: "1px solid var(--accent-border)",
      borderRadius: 20, marginTop: 6,
    }}>
      ↩ {count} memor{count === 1 ? "y" : "ies"} recalled from Walrus
    </span>
  );
}

// ── Message bubble ─────────────────────────────────────────────────────────

function Bubble({ msg, memoriesUsed }: { msg: ChatMessage; memoriesUsed?: number }) {
  const isUser = msg.role === "user";
  return (
    <div style={{
      display: "flex", flexDirection: "column",
      alignItems: isUser ? "flex-end" : "flex-start",
      marginBottom: 16,
    }}>
      <div style={{
        maxWidth: "78%",
        padding: "10px 14px",
        borderRadius: isUser ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
        background: isUser ? "var(--user-bg)" : "var(--surface)",
        color: isUser ? "var(--user-text)" : "var(--text)",
        border: isUser ? "none" : "1px solid var(--border)",
        lineHeight: 1.55,
        fontSize: 15,
        whiteSpace: "pre-wrap",
      }}>
        {msg.content}
      </div>
      <span style={{ fontSize: 11, color: "var(--text-3)", marginTop: 3, marginLeft: 4, marginRight: 4 }}>
        {formatTime(msg.timestamp)}
      </span>
      {!isUser && <MemoryBadge count={memoriesUsed ?? 0} />}
    </div>
  );
}

// ── Typing indicator ───────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "10px 14px",
      background: "var(--surface)", border: "1px solid var(--border)",
      borderRadius: "18px 18px 18px 4px", width: "fit-content", marginBottom: 16 }}>
      {[0, 1, 2].map(i => (
        <span key={i} style={{
          width: 7, height: 7, borderRadius: "50%", background: "var(--text-3)",
          animation: "bounce 1.2s ease-in-out infinite",
          animationDelay: `${i * 0.2}s`,
        }} />
      ))}
      <style>{`@keyframes bounce { 0%,80%,100%{transform:translateY(0)} 40%{transform:translateY(-6px)} }`}</style>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────

export default function Home() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [memoryCounts, setMemoryCounts] = useState<Record<string, number>>({});
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"checking" | "ok" | "error">("checking");
  const [userId, setUserId] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Persist userId in localStorage so the same MemWal namespace is reused across sessions
  useEffect(() => {
    const stored = localStorage.getItem("memwal-user-id");
    if (stored) {
      setUserId(stored);
    } else {
      const id = `user-${generateId()}`;
      localStorage.setItem("memwal-user-id", id);
      setUserId(id);
    }
  }, []);

  // Health check on mount
  useEffect(() => {
    fetch("/api/health")
      .then(r => r.json())
      .then(d => setStatus(d.ok ? "ok" : "error"))
      .catch(() => setStatus("error"));
  }, []);

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: generateId(),
      role: "user",
      content: text,
      timestamp: Date.now(),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [...messages, userMsg], userId }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Request failed");
      }

      const data = await res.json();
      setMessages(prev => [...prev, data.message]);
      setMemoryCounts(prev => ({ ...prev, [data.message.id]: data.memoriesUsed }));
    } catch (err) {
      const errMsg: ChatMessage = {
        id: generateId(),
        role: "assistant",
        content: `Error: ${err instanceof Error ? err.message : String(err)}`,
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, errMsg]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  }

  const isEmpty = messages.length === 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", maxWidth: 720, margin: "0 auto" }}>

      {/* Header */}
      <header style={{
        padding: "16px 20px", borderBottom: "1px solid var(--border)",
        background: "var(--surface)",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        flexShrink: 0,
      }}>
        <div>
          <h1 style={{ fontSize: 16, fontWeight: 600, letterSpacing: -0.3 }}>MemWal assistant</h1>
          <p style={{ fontSize: 12, color: "var(--text-2)", marginTop: 1 }}>
            Memory persisted on Walrus · Ownership on Sui
          </p>
        </div>
        <StatusBadge status={status} />
      </header>

      {/* Messages */}
      <main style={{ flex: 1, overflowY: "auto", padding: "24px 20px" }}>
        {isEmpty && (
          <div style={{ textAlign: "center", padding: "60px 20px", color: "var(--text-2)" }}>
            <p style={{ fontSize: 28, marginBottom: 12 }}>👋</p>
            <p style={{ fontSize: 16, fontWeight: 500, color: "var(--text)", marginBottom: 8 }}>
              Hi, I'm your persistent assistant
            </p>
            <p style={{ fontSize: 14, maxWidth: 380, margin: "0 auto 24px" }}>
              Everything you tell me is stored on Walrus decentralised storage and retrieved
              with MemWal — I'll remember you across sessions.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }}>
              {[
                "My name is Alex and I'm building on Sui",
                "I prefer concise answers and code examples",
                "What do you know about me so far?",
              ].map(s => (
                <button key={s} onClick={() => { setInput(s); inputRef.current?.focus(); }}
                  style={{
                    padding: "8px 16px", borderRadius: 20, fontSize: 13,
                    border: "1px solid var(--border)", background: "var(--surface)",
                    color: "var(--text-2)", transition: "all 0.15s",
                  }}
                  onMouseEnter={e => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; (e.target as HTMLElement).style.color = "var(--accent)"; }}
                  onMouseLeave={e => { (e.target as HTMLElement).style.borderColor = "var(--border)"; (e.target as HTMLElement).style.color = "var(--text-2)"; }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map(msg => (
          <Bubble key={msg.id} msg={msg} memoriesUsed={memoryCounts[msg.id]} />
        ))}

        {loading && <TypingIndicator />}
        <div ref={bottomRef} />
      </main>

      {/* Input */}
      <footer style={{
        padding: "12px 20px 20px",
        borderTop: "1px solid var(--border)",
        background: "var(--surface)",
        flexShrink: 0,
      }}>
        <div style={{
          display: "flex", gap: 10, alignItems: "flex-end",
          background: "var(--surface-2)", borderRadius: 12,
          border: "1px solid var(--border)", padding: "8px 12px",
        }}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Send a message… (Shift+Enter for new line)"
            rows={1}
            style={{
              flex: 1, resize: "none", border: "none", outline: "none",
              background: "transparent", color: "var(--text)", fontSize: 15,
              lineHeight: 1.5, maxHeight: 160, overflowY: "auto", padding: 0,
            }}
            onInput={e => {
              const el = e.target as HTMLTextAreaElement;
              el.style.height = "auto";
              el.style.height = Math.min(el.scrollHeight, 160) + "px";
            }}
          />
          <button
            onClick={send}
            disabled={!input.trim() || loading}
            style={{
              width: 36, height: 36, borderRadius: 10, flexShrink: 0,
              border: "none",
              background: input.trim() && !loading ? "var(--accent)" : "var(--border)",
              color: input.trim() && !loading ? "#fff" : "var(--text-3)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 18, transition: "background 0.15s",
            }}
            aria-label="Send"
          >
            ↑
          </button>
        </div>
        <p style={{ fontSize: 11, color: "var(--text-3)", marginTop: 6, textAlign: "center" }}>
          Session ID: <code style={{ fontSize: 10 }}>{userId}</code>
        </p>
      </footer>
    </div>
  );
}
