import { useEffect, useRef } from 'react';
import {
  enrichPairCandidates,
  type PairWatchlistCandidate,
  type PairWatchlistItem,
} from '../../../services/pairWatchlists';

const VISIBLE_ENRICHMENT_CONCURRENCY = 3;

export function useVisibleItemEnrichment(
  visibleItems: PairWatchlistItem[],
  onItem: (item: PairWatchlistItem) => void,
  enabled: boolean,
): void {
  const inFlightRef = useRef(new Set<string>());
  const completedRef = useRef(new Set<string>());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const candidates: PairWatchlistCandidate[] = [];
    for (const item of visibleItems) {
      if (item.enriched) {
        completedRef.current.add(item.slug);
        continue;
      }
      if (inFlightRef.current.has(item.slug) || completedRef.current.has(item.slug)) {
        continue;
      }

      inFlightRef.current.add(item.slug);
      candidates.push({
        slug: item.slug,
        source: item.source,
        order: item.order,
        sourceOrder: item.sourceOrder,
      });
    }

    if (candidates.length === 0) return;

    void enrichPairCandidates(
      candidates,
      VISIBLE_ENRICHMENT_CONCURRENCY,
      (item) => {
        if (!mountedRef.current) return;
        completedRef.current.add(item.slug);
        onItem(item);
      },
      undefined,
    ).finally(() => {
      for (const candidate of candidates) {
        inFlightRef.current.delete(candidate.slug);
      }
    });
  }, [enabled, onItem, visibleItems]);
}
