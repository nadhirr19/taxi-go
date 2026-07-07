import { QueryClient } from '@tanstack/react-query';

/**
 * Shared React Query client.
 * Defaults tuned for a realtime app: data is considered fresh briefly
 * because Supabase realtime subscriptions push most updates.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
