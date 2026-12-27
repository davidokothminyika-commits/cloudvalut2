import type { NotificationDto } from "@cloudvault/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api-client";

export const NOTIFICATIONS_KEY = ["notifications"] as const;

export function useNotifications(page = 1, pageSize = 25, unreadOnly = false) {
  const query = `?page=${page}&pageSize=${pageSize}${unreadOnly ? "&unreadOnly=true" : ""}`;
  return useQuery({
    queryKey: [...NOTIFICATIONS_KEY, "list", page, pageSize, unreadOnly],
    queryFn: () => apiRequest<NotificationDto[]>(`/notifications${query}`),
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: [...NOTIFICATIONS_KEY, "unread-count"],
    queryFn: async () => {
      const result = await apiRequest<{ count: number }>("/notifications/unread-count");
      return result.count;
    },
    refetchInterval: 30_000,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ updated: boolean }>(`/notifications/${id}/read`, { method: "PATCH" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest<{ updated: boolean }>("/notifications/read-all", { method: "PATCH" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
    },
  });
}

export function useDeleteNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ deleted: boolean }>(`/notifications/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
    },
  });
}