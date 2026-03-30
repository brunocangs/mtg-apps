import { useQuery } from '@tanstack/react-query';
import type { CardRecommendation, RecommendationRequest } from '@mtg-apps/types';
import { useDebounce } from './useDebounce';

async function fetchRecommendations(
  request: RecommendationRequest,
  signal: AbortSignal,
): Promise<CardRecommendation[]> {
  const res = await fetch('/api/recommendations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    signal,
  });
  if (!res.ok) throw new Error('fetch-error');
  return res.json();
}

export function useRecommendations(request: RecommendationRequest | null) {
  const debouncedCardIds = useDebounce(request?.currentCardIds ?? [], 500);

  const stableRequest = request ? { ...request, currentCardIds: debouncedCardIds } : null;

  return useQuery({
    queryKey: [
      'recommendations',
      stableRequest?.commanderId,
      debouncedCardIds,
      stableRequest?.colorIdentity,
      stableRequest?.strategy ?? '',
    ],
    queryFn: ({ signal }) => fetchRecommendations(stableRequest!, signal),
    enabled: stableRequest !== null,
    staleTime: 120_000,
  });
}
