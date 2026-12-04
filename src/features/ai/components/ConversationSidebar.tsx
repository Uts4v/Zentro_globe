import type { AIConversation } from "../types/ai.types";
import { Loader2, Plus, Trash2 } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

type ConversationSidebarProps = {
  handleNewChat: () => void;
  convsLoading: boolean;
  conversations: NoInfer<AIConversation[]> | undefined;
  activeConvId: string | undefined;
  setActiveConvId: Dispatch<SetStateAction<string | undefined>>;
  handleDelete: (id: string, e: React.MouseEvent) => Promise<void>;
};

export function ConversationSidebar({
  handleNewChat,
  convsLoading,
  conversations,
  activeConvId,
  setActiveConvId,
  handleDelete,
}: ConversationSidebarProps) {
  return (
    <aside className="hidden w-64 shrink-0 flex-col rounded-xl border border-border bg-muted/30 sm:flex">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold">Conversations</h2>
        <button
          onClick={handleNewChat}
          className="grid h-7 w-7 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
          title="New conversation"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {convsLoading && (
          <div className="flex justify-center py-8">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        )}
        {conversations?.map((conv) => (
          <div
            key={conv.id}
            className={`group relative rounded-lg text-left text-xs transition-colors ${
              activeConvId === conv.id
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted"
            }`}
          >
            <button onClick={() => setActiveConvId(conv.id)} className="w-full px-3 py-2 text-left">
              <p className="truncate font-medium">{conv.title}</p>
              <p className="mt-0.5 opacity-60">{new Date(conv.updated_at).toLocaleDateString()}</p>
            </button>
            <button
              onClick={(e) => handleDelete(conv.id, e)}
              className="absolute right-1 top-1/2 -translate-y-1/2 grid h-6 w-6 place-items-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
              title="Delete conversation"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        ))}
        {!convsLoading && conversations?.length === 0 && (
          <p className="px-3 py-4 text-center text-xs text-muted-foreground">
            No conversations yet
          </p>
        )}
      </div>
    </aside>
  );
}
