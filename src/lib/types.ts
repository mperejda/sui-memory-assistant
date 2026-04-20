export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

export interface MemoryItem {
  content: string;
  score?: number;
}

export interface ChatApiRequest {
  messages: ChatMessage[];
  userId?: string;
}

export interface ChatApiResponse {
  message: ChatMessage;
  memoriesUsed: number;
}

export interface HealthApiResponse {
  ok: boolean;
  memwal: boolean;
  error?: string;
}
