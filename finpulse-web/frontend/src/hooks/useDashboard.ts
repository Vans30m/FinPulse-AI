import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { dashboardService } from '../services/dashboardService';
import toast from 'react-hot-toast';

// WATCHLISTS
export function useWatchlists() {
  return useQuery({
    queryKey: ['watchlists'],
    queryFn: dashboardService.getWatchlists
  });
}

export function useCreateWatchlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: dashboardService.createWatchlist,
    onSuccess: (newWatchlist) => {
      if (newWatchlist?.id) {
        queryClient.setQueryData(['watchlists'], (old: any[] | undefined) => {
          const prev = Array.isArray(old) ? old : [];
          if (prev.some((w) => w.id === newWatchlist.id)) return prev;
          return [...prev, { items: [], ...newWatchlist }];
        });
      }
      queryClient.invalidateQueries({ queryKey: ['watchlists'] });
      toast.success('Watchlist created successfully');
    }
  });
}

export function useDeleteWatchlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: dashboardService.deleteWatchlist,
    onSuccess: (_, deletedId) => {
      queryClient.setQueryData(['watchlists'], (old: any[] | undefined) => {
        if (!Array.isArray(old)) return old;
        return old.filter((w) => w.id !== deletedId);
      });
      queryClient.invalidateQueries({ queryKey: ['watchlists'] });
      toast.success('Watchlist deleted');
    }
  });
}

export function useRenameWatchlist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      dashboardService.renameWatchlist(id, name),
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(['watchlists'], (old: any[] | undefined) => {
        if (!Array.isArray(old)) return old;
        return old.map((w) => (w.id === variables.id ? { ...w, name: updated?.name || variables.name } : w));
      });
      queryClient.invalidateQueries({ queryKey: ['watchlists'] });
      toast.success('Watchlist renamed');
    }
  });
}

export function useAddWatchlistItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ listId, item }: { listId: string; item: any }) =>
      dashboardService.addWatchlistItem(listId, item),
    onSuccess: (createdItem, variables) => {
      if (createdItem) {
        queryClient.setQueryData(['watchlists'], (old: any[] | undefined) => {
          if (!Array.isArray(old)) return old;
          const targetSymbol = (createdItem.symbol || variables.item?.symbol || '').trim().toUpperCase();
          return old.map((list) => {
            if (list.id !== variables.listId) return list;
            const items = Array.isArray(list.items) ? list.items : [];
            const existingIdx = items.findIndex(
              (item: any) => item.id === createdItem.id || item.symbol?.trim().toUpperCase() === targetSymbol
            );
            const nextItems =
              existingIdx >= 0
                ? items.map((item: any, idx: number) => (idx === existingIdx ? createdItem : item))
                : [...items, createdItem];
            return { ...list, items: nextItems };
          });
        });
      }
      queryClient.invalidateQueries({ queryKey: ['watchlists'] });
      queryClient.invalidateQueries({ queryKey: ['watchlist-ai-rankings', variables.listId] });
      queryClient.invalidateQueries({ queryKey: ['watchlist-ai-rankings'] });
      toast.success('Asset added to watchlist');
    }
  });
}

export function useRemoveWatchlistItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: dashboardService.removeWatchlistItem,
    onSuccess: (_, itemId) => {
      queryClient.setQueryData(['watchlists'], (old: any[] | undefined) => {
        if (!Array.isArray(old)) return old;
        return old.map((list) => ({
          ...list,
          items: Array.isArray(list.items)
            ? list.items.filter((item: any) => item.id !== itemId)
            : []
        }));
      });
      queryClient.invalidateQueries({ queryKey: ['watchlists'] });
      queryClient.invalidateQueries({ queryKey: ['watchlist-ai-rankings'] });
      toast.success('Asset removed from watchlist');
    }
  });
}

export function useUpdateWatchlistItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, data }: { itemId: string; data: any }) =>
      dashboardService.updateWatchlistItem(itemId, data),
    onSuccess: (updatedItem, variables) => {
      queryClient.setQueryData(['watchlists'], (old: any[] | undefined) => {
        if (!Array.isArray(old)) return old;
        return old.map((list) => ({
          ...list,
          items: Array.isArray(list.items)
            ? list.items.map((item: any) =>
                item.id === variables.itemId
                  ? { ...item, notes: updatedItem?.notes ?? variables.data?.notes ?? null }
                  : item
              )
            : []
        }));
      });
      queryClient.invalidateQueries({ queryKey: ['watchlists'] });
      toast.success('Note updated');
    }
  });
}

// FIX: explicit response shape for the AI rankings endpoint, matching
// what the backend now returns: { source: 'live' | 'fallback', rankings: [...] }.
// This lets consumers (e.g. watchlist.tsx) read `.rankings` / `.source`
// off `data` directly without a local cast or a "Property does not
// exist" type error.
export interface WatchlistAIRanking {
  symbol: string;
  score: number;
  reason: string;
}

export interface WatchlistAIRankingsResponse {
  source: 'live' | 'fallback';
  rankings: WatchlistAIRanking[];
}

export function useWatchlistAIRankings(id: string) {
  return useQuery({
    queryKey: ['watchlist-ai-rankings', id],
    queryFn: () => dashboardService.getWatchlistAIRankings(id) as Promise<WatchlistAIRankingsResponse>,
    enabled: !!id,
    staleTime: 5 * 60 * 1000, // 5 minutes — AI scores don't change that fast
    retry: 1,
  });
}