import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiGet, apiRequest, ApiRequestError } from "@/lib/api-client";

export interface CurrentUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  role: "USER" | "ADMIN";
  status: string;
  bio: string | null;
  emailVerifiedAt: string | null;
  storageUsedBytes: number;
  storageLimitBytes: number;
  storageAvailableBytes: number;
  overQuota: boolean;
  hasAvatar: boolean;
  createdAt: string;
}

export const AUTH_QUERY_KEY = ["auth", "me"] as const;

/** Returns the signed-in user, or null when there is no session. */
export function useCurrentUser() {
  return useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: async () => {
      try {
        return await apiGet<CurrentUser>("/auth/me");
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 401) {
          return null;
        }
        throw error;
      }
    },
    staleTime: 60_000,
  });
}

export interface LoginPayload {
  identifier: string;
  password: string;
}

export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: LoginPayload) =>
      apiRequest<CurrentUser>("/auth/login", { method: "POST", body: payload }),
    onSuccess: (user) => {
      queryClient.setQueryData(AUTH_QUERY_KEY, user);
    },
  });
}

export interface RegisterPayload {
  fullName: string;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export function useRegister() {
  return useMutation({
    mutationFn: (payload: RegisterPayload) =>
      apiRequest<null>("/auth/register", { method: "POST", body: payload }),
  });
}

export function useVerifyEmail() {
  return useMutation({
    mutationFn: (token: string) =>
      apiRequest<null>("/auth/verify-email", { method: "POST", body: { token } }),
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (email: string) =>
      apiRequest<null>("/auth/forgot-password", { method: "POST", body: { email } }),
  });
}

export interface ResetPasswordPayload {
  token: string;
  password: string;
  confirmPassword: string;
}

export function useResetPassword() {
  return useMutation({
    mutationFn: ({ token, password, confirmPassword }: ResetPasswordPayload) =>
      apiRequest<null>("/auth/reset-password", {
        method: "POST",
        body: { token, password, confirmPassword },
      }),
  });
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => apiRequest<null>("/auth/logout", { method: "POST" }),
    onSettled: () => {
      queryClient.setQueryData(AUTH_QUERY_KEY, null);
      queryClient.clear();
    },
  });
}
