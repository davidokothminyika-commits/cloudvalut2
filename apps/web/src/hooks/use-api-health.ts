import { useQuery } from "@tanstack/react-query";

import { apiGet } from "@/lib/api-client";

export interface ApiHealth {
  status: "ok";
  environment: string;
  uptimeSeconds: number;
}

export function useApiHealth() {
  return useQuery({
    queryKey: ["system", "health"],
    queryFn: () => apiGet<ApiHealth>("/health"),
    staleTime: 15_000,
  });
}
