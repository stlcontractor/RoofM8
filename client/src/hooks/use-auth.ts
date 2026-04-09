import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { api } from '@shared/routes';
import type { User, Team } from '@shared/schema';

export type AuthUser = Omit<User, 'password'> & { team?: Team };

export function useAuth() {
  const { data: user, isLoading } = useQuery({
    queryKey: [api.auth.me.path],
    queryFn: async () => {
      const response = await fetch(api.auth.me.path);
      if (response.status === 401) return null;
      if (!response.ok) throw new Error('Failed to fetch user');
      return response.json() as Promise<AuthUser>;
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest(api.auth.logout.path, {
        method: 'POST',
      });
      return response;
    },
    onSuccess: () => {
      queryClient.setQueryData([api.auth.me.path], null);
      window.location.href = '/login';
    },
  });

  return { user, isLoading, logoutMutation };
}
