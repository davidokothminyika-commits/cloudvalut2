import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { AUTH_QUERY_KEY, type CurrentUser } from "@/features/auth/auth-api";
import { apiGet, apiRequest, apiUpload } from "@/lib/api-client";


export function useUploadAvatar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("avatar", file);
      return apiUpload<null>("/users/me/avatar", formData);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
    },
  });
}

export function useDeleteAvatar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest<null>("/users/me/avatar", { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
    },
  });
}

export interface UpdateProfilePayload {
  fullName?: string;
  username?: string;
  bio?: string | null;
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateProfilePayload) =>
      apiRequest<CurrentUser>("/users/me", { method: "PATCH", body: payload }),
    onSuccess: (user) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, user);
    },
  });
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export function useChangePassword() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ChangePasswordPayload) =>
      apiRequest<null>("/users/me/password", { method: "PATCH", body: payload }),
    onSuccess: () => {
      queryClient.clear();
    },
  });
}

export interface Session {
  id: string;
  createdAt: string;
  expiresAt: string;
  current: boolean;
}

export const SESSIONS_QUERY_KEY = ["users", "me", "sessions"] as const;

export function useSessions() {
  return useQuery({
    queryKey: SESSIONS_QUERY_KEY,
    queryFn: () => apiGet<Session[]>("/users/me/sessions"),
  });
}

export function useRequestEmailChange() {
  return useMutation({
    mutationFn: (newEmail: string) =>
      apiRequest<null>("/users/me/email", { method: "PATCH", body: { newEmail } }),
  });
}

export function useConfirmEmailChange() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (token: string) =>
      apiRequest<CurrentUser>("/users/me/email/verify", {
        method: "POST",
        body: { token },
      }),
    onSuccess: (user) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, user);
    },
  });
}

export interface DeleteAccountPayload {
  password: string;
  confirmUsername: string;
}

export function useDeleteAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: DeleteAccountPayload) =>
      apiRequest<null>("/users/me", { method: "DELETE", body: payload }),
    onSuccess: () => {
      queryClient.clear();
    },
  });
}

export function useRevokeSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sessionId: string) =>
      apiRequest<null>(`/users/me/sessions/${sessionId}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SESSIONS_QUERY_KEY });
    },
  });
}
