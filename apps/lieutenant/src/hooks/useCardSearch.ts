import { useQuery } from '@tanstack/react-query';
import type { ScryfallCard, ScryfallList } from '@mtg-apps/types';
import { useDebounce } from './useDebounce';

async function fetchCards(
  query: string,
  signal: AbortSignal,
): Promise<ScryfallList<ScryfallCard>> {
  const res = await fetch(`/api/cards/search?q=${encodeURIComponent(query)}&page=1`, { signal });
  if (!res.ok) throw new Error('fetch-error');
  return res.json();
}

export function useCardSearch(query: string) {
  const debouncedQuery = useDebounce(query, 400);

  return {
    ...useQuery({
      queryKey: ['card-search', debouncedQuery],
      queryFn: ({ signal }) => fetchCards(debouncedQuery, signal),
      enabled: debouncedQuery.length >= 2,
      staleTime: 30_000,
    }),
    debouncedQuery,
  };
}
