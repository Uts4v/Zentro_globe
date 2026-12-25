import { useEffect, useState } from "react";
import { Bell, CheckCheck, Trash2, Loader2 } from "lucide-react";
import { Pagination, paginate } from "@/shared/components/Pagination";

import { useNotifications, useNotificationActions } from "../hooks/useNotifications";
import { NotificationList } from "../components/NotificationList";

export function NotificationsPage() {
  const { data, isLoading, isError, refetch } = useNotifications();
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

  const { markAllRead, markRead, clearAll } = useNotificationActions();

  const unreadCount = data?.filter((n) => !n.is_read).length ?? 0;
  const paged = paginate(data ?? [], page, PAGE_SIZE);
  useEffect(() => { setPage(paged.page); }, [paged.page]);

  return (
    <div className="mx-auto max-w-lg px-5 pb-28 pt-6">
      {/* Header */}
      <div className="mb-6 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Inbox</p>
          <h1 className="font-display mt-1 text-4xl text-foreground">Notifications</h1>
          <p className="mt-1 text-xs text-muted-foreground">Last 7 days</p>
        </div>
        <div className="flex flex-col items-end gap-2 pt-1">
          {unreadCount > 0 && (
            <button
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-mist disabled:opacity-50"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          )}
          {(data?.length ?? 0) > 0 && (
            <button
              onClick={() => clearAll.mutate()}
              disabled={clearAll.isPending}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900 disabled:opacity-50"
            >
              {clearAll.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* States */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-3xl bg-mist" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-3xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950 p-6 text-sm text-red-700 dark:text-red-300">
          Unable to load notifications.{" "}
          <button onClick={() => refetch()} className="underline">
            Retry
          </button>
        </div>
      ) : !data || data.length === 0 ? (
        <div className="glass rounded-3xl p-12 text-center">
          <Bell className="mx-auto h-8 w-8 text-muted-foreground" strokeWidth={1.5} />
          <p className="mt-4 text-sm font-medium text-foreground">All quiet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Orders, missions, and rewards will show up here.
          </p>
        </div>
      ) : (
        <>
          <NotificationList data={paged.items} onMarkRead={markRead.mutate} markingRead={markRead.isPending} />
          <Pagination page={paged.page} totalPages={paged.totalPages} onPage={setPage} totalCount={paged.totalCount} pageSize={PAGE_SIZE} noun="notifications" />
        </>
      )}
    </div>
  );
}
