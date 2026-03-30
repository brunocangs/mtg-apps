import { useQuery } from '@tanstack/react-query';
import type { ScryfallCard, ScryfallList } from '@mtg-apps/types';

async function fetchCommander(
  name: string,
  signal: AbortSignal,
): Promise<ScryfallList<ScryfallCard>> {
  const res = await fetch(`/api/commanders?q=${encodeURIComponent(name)}&page=1`, { signal });
  if (!res.ok) throw new Error('fetch-error');
  return res.json();
}

export function useCommanderSearch(name: string) {
  return useQuery({
    queryKey: ['commander-search', name],
    queryFn: ({ signal }) => fetchCommander(name, signal),
    enabled: name.length >= 2,
    staleTime: 60_000,
  });
}
