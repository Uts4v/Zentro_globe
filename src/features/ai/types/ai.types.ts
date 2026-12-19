export interface AIConversation {
  id: string;
  title: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface AIConversationMessage {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string | null;
  tool_calls: any[] | null;
  tool_results: any[] | null;
  input_tokens: number | null;
  output_tokens: number | null;
  created_at: string;
}

export interface ConversationDetail {
  conversation: AIConversation;
  messages: AIConversationMessage[];
}

export interface ChatResponse {
  message_id: string;
  content: string;
  conversation_id: string;
  request_id: string;
  tokens: number | null;
}
