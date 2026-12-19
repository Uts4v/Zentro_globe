import { apiUrl, djangoFetch } from "@/shared/lib/django-api-base";
import { djangoHeaders as authHeaders } from "@/shared/lib/auth";
import { aiApiRoutes } from "./routes";
import type { AIConversation, ChatResponse, ConversationDetail } from "../types/ai.types";

export const chatApi = {
  send: async (message: string, conversationId?: string): Promise<ChatResponse> => {
    const data = await djangoFetch<ChatResponse>(apiUrl(aiApiRoutes.chat), {
      method: "POST",
      headers: authHeaders(true),
      body: JSON.stringify({
        message,
        conversation_id: conversationId || null,
      }),
    });
    return data;
  },
};

export const conversationApi = {
  list: async (): Promise<AIConversation[]> => {
    const data = await djangoFetch<AIConversation[]>(apiUrl(aiApiRoutes.conversations), {
      headers: authHeaders(),
    });
    return data;
  },
  get: async (id: string): Promise<ConversationDetail> => {
    const data = await djangoFetch<ConversationDetail>(apiUrl(aiApiRoutes.conversation(id)), {
      headers: authHeaders(),
    });
    return data;
  },
  delete: async (id: string): Promise<void> => {
    await djangoFetch<void>(apiUrl(aiApiRoutes.conversation(id)), {
      method: "DELETE",
      headers: authHeaders(),
    });
  },
};
