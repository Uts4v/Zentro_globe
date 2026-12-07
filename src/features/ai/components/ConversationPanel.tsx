import type { ConversationDetail, AIConversationMessage } from "../types/ai.types";
import { Send, Loader2, MessageCircle, Plus, ArrowLeft } from "lucide-react";
import type { RefObject, Dispatch, SetStateAction } from "react";

type ConversationPanelProps = {
  activeConvId: string | undefined;
  activeConv: ConversationDetail | undefined;
  handleNewChat: () => void;
  msgsLoading: boolean;
  messages: AIConversationMessage[];
  sending: boolean;
  bottomRef: RefObject<HTMLDivElement | null>;
  handleSend: (e: React.FormEvent) => Promise<void>;
  input: string;
  setInput: Dispatch<SetStateAction<string>>;
};

export function ConversationPanel({
  activeConvId,
  activeConv,
  handleNewChat,
  msgsLoading,
  messages,
  sending,
  bottomRef,
  handleSend,
  input,
  setInput,
}: ConversationPanelProps) {
  return (
    <div className="flex flex-1 flex-col rounded-xl border border-border">
      {activeConvId && activeConv ? (
        <>
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <button
              onClick={handleNewChat}
              className="grid h-7 w-7 place-items-center rounded-lg text-muted-foreground hover:bg-muted sm:hidden"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <h3 className="truncate text-sm font-medium">{activeConv.conversation.title}</h3>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {msgsLoading && (
              <div className="flex justify-center py-8">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            )}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl bg-muted px-4 py-2 text-sm text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" /> Thinking...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 border-t border-border p-4"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question..."
              disabled={sending}
              className="flex-1 rounded-xl border border-border bg-muted px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus:border-primary disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground disabled:opacity-40"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </form>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center text-center text-sm text-muted-foreground">
          <MessageCircle className="mb-3 h-10 w-10 opacity-30" />
          <p className="mb-1 font-medium text-foreground">Merchant Assistant</p>
          <p className="max-w-xs">
            Select a conversation or start a new one to ask about your store.
          </p>
          <button
            onClick={handleNewChat}
            className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            <Plus className="mr-1.5 inline h-4 w-4" /> New conversation
          </button>
        </div>
      )}
    </div>
  );
}
