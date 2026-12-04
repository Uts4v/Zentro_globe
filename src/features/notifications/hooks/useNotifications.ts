import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Notification } from "@/shared/types/api.types";
import { notificationApi } from "@/features/notifications/api/notifications";

export function useNotifications() {
  return useQuery<Notification[]>({
    queryKey: ["notifications", "list"],
    queryFn: notificationApi.list,
    staleTime: 30_000,
    retry: false,
  });
}

export function useNotificationActions() {
  const queryClient = useQueryClient();
  const markAllRead = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const markRead = useMutation({
    mutationFn: (id: string) => notificationApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const clearAll = useMutation({
    mutationFn: () => notificationApi.clearAll(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
  return { markAllRead, markRead, clearAll };
}
