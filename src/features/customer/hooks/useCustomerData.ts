import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { profileService } from '@/features/customer/services/profileService';
import { favoritesService } from '@/features/customer/services/favoritesService';
import type { FavoritePlaceInput } from '@/types/models';

/** Stable query keys so caches invalidate predictably. */
export const customerKeys = {
  profile: (id: string) => ['profile', id] as const,
  customer: (id: string) => ['customer', id] as const,
  favorites: (id: string) => ['favorites', id] as const,
};

export function useProfile(userId: string | undefined) {
  return useQuery({
    queryKey: customerKeys.profile(userId ?? 'anon'),
    queryFn: () => profileService.getProfile(userId as string),
    enabled: Boolean(userId),
  });
}

export function useCustomer(userId: string | undefined) {
  return useQuery({
    queryKey: customerKeys.customer(userId ?? 'anon'),
    queryFn: () => profileService.getCustomer(userId as string),
    enabled: Boolean(userId),
  });
}

export function useUpdateCustomer(userId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: { firstName?: string | null; lastName?: string | null }) =>
      profileService.updateCustomer(userId, patch),
    onSuccess: (customer) => {
      qc.setQueryData(customerKeys.customer(userId), customer);
    },
  });
}

export function useUpdateLanguage(userId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (language: string) => profileService.updateLanguage(userId, language),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: customerKeys.profile(userId) });
    },
  });
}

export function useFavorites(customerId: string | undefined) {
  return useQuery({
    queryKey: customerKeys.favorites(customerId ?? 'anon'),
    queryFn: () => favoritesService.list(customerId as string),
    enabled: Boolean(customerId),
  });
}

export function useAddFavorite(customerId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: FavoritePlaceInput) => favoritesService.create(customerId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: customerKeys.favorites(customerId) });
    },
  });
}

export function useRemoveFavorite(customerId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => favoritesService.remove(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: customerKeys.favorites(customerId) });
    },
  });
}
