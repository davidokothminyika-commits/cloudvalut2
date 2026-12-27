import type {
  CreateShareInput,
  CreateShareResult,
  ShareLinkDto,
  SharedFileDto,
} from "@cloudvault/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiGet, apiRequest } from "@/lib/api-client";

export const SHARES_KEY = ["shares"] as const;

export function useShares(page = 1, pageSize = 25) {
  return useQuery({
    queryKey: [...SHARES_KEY, "list", page, pageSize],
    queryFn: () =>
      apiRequest<ShareLinkDto[]>(`/shares?page=${page}&pageSize=${pageSize}`),
  });
}

export function useCreateShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateShareInput) =>
      apiRequest<CreateShareResult>("/shares", { method: "POST", body: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SHARES_KEY });
    },
  });
}

export function useRevokeShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<ShareLinkDto>(`/shares/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SHARES_KEY });
    },
  });
}

export function usePublicShare(token: string) {
  return useQuery({
    queryKey: [...SHARES_KEY, "public", token],
    queryFn: () => apiGet<SharedFileDto>(`/shares/${token}`),
    retry: false,
  });
}

export function useVerifySharePassword(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (password: string) =>
      apiRequest<{ verified: boolean }>(`/shares/${token}/verify`, {
        method: "POST",
        body: { password },
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [...SHARES_KEY, "public", token] });
    },
  });
}