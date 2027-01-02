export const aiApiRoutes = {
  chat: "/ai/chat/",
  conversations: "/ai/conversations/",
  conversation: (id: string) => `/ai/conversations/${id}/`,
} as const;
