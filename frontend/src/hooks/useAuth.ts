import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/api";

export interface User {
  id: string;
  name: string;
  email: string;
  role: "OWNER" | "CASHIER";
  is_active: boolean;
}

export function useAuth() {
  const queryClient = useQueryClient();

  // Query to fetch currently logged in user info
  const { data: user, isLoading, error, refetch } = useQuery<User>({
    queryKey: ["auth-me"],
    queryFn: async () => {
      const response = await api.get("/auth/me");
      return response.data.data;
    },
    retry: false,
    staleTime: 10 * 60 * 1000, // Cache for 10 minutes
  });

  // Mutation to handle logging in
  const loginMutation = useMutation({
    mutationFn: async (credentials: any) => {
      const response = await api.post("/auth/login", credentials);
      return response.data.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["auth-me"], data);
      queryClient.invalidateQueries();
    },
  });

  // Mutation to handle logging out
  const logoutMutation = useMutation({
    mutationFn: async () => {
      await api.post("/auth/logout");
    },
    onSuccess: () => {
      queryClient.setQueryData(["auth-me"], null);
      queryClient.clear();
    },
  });

  return {
    user,
    isLoading,
    isAuthenticated: !!user && !error,
    isOwner: user?.role === "OWNER",
    login: loginMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    loginError: loginMutation.error,
    logout: logoutMutation.mutateAsync,
    isLoggingOut: logoutMutation.isPending,
    refetch,
  };
}
