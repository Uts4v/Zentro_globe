import { useState, useRef, useEffect } from "react";

import {
  useConversations,
  useConversation,
  useSendMessage,
  useDeleteConversation,
} from "../hooks/useAIConversations";
import { ConversationSidebar } from "../components/ConversationSidebar";
import { ConversationPanel } from "../components/ConversationPanel";

export function AIPage() {
  const { data: conversations, isLoading: convsLoading } = useConversations();
  const [activeConvId, setActiveConvId] = useState<string | undefined>();
  const { data: activeConv, isLoading: msgsLoading } = useConversation(activeConvId);
  const sendMutation = useSendMessage();
  const deleteMutation = useDeleteConversation();
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const messages = activeConv?.messages ?? [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const text = input.trim();
    setInput("");
    setSending(true);
    try {
      const result = await sendMutation.mutateAsync({
        message: text,
        conversationId: activeConvId,
      });
      setActiveConvId(result.conversation_id);
    } finally {
      setSending(false);
    }
  }

  function handleNewChat() {
    setActiveConvId(undefined);
  }

  async function handleDelete(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (activeConvId === id) setActiveConvId(undefined);
    await deleteMutation.mutateAsync(id);
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-8rem)] max-w-5xl gap-4">
      <ConversationSidebar
        handleNewChat={handleNewChat}
        convsLoading={convsLoading}
        conversations={conversations}
        activeConvId={activeConvId}
        setActiveConvId={setActiveConvId}
        handleDelete={handleDelete}
      />

      <ConversationPanel
        activeConvId={activeConvId}
        activeConv={activeConv}
        handleNewChat={handleNewChat}
        msgsLoading={msgsLoading}
        messages={messages}
        sending={sending}
        bottomRef={bottomRef}
        handleSend={handleSend}
        input={input}
        setInput={setInput}
      />
    </div>
  );
}
