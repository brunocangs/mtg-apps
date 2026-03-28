import { useQuery } from '@tanstack/react-query';
import { useDebounce } from './useDebounce';

async function fetchSuggestions(q: string, signal: AbortSignal): Promise<string[]> {
  const res = await fetch(`/api/commanders/autocomplete?q=${encodeURIComponent(q)}`, { signal });
  if (res.status === 429) {
    const err = new Error('rate-limited') as Error & { status: number };
    err.status = 429;
    throw err;
  }
  if (!res.ok) throw new Error('fetch-error');
  return res.json();
}

export function useCommanderAutocomplete(query: string) {
  const debouncedQuery = useDebounce(query, 300);

  return {
    ...useQuery({
      queryKey: ['commander-autocomplete', debouncedQuery],
      queryFn: ({ signal }) => fetchSuggestions(debouncedQuery, signal),
      enabled: debouncedQuery.length >= 2,
      staleTime: 30_000,
    }),
    debouncedQuery,
  };
}
