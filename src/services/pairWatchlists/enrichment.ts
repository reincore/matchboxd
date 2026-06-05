import { scrapeFilm, type LetterboxdFilmDetails } from '../letterboxdScrape';
import { buildEnrichedItem } from './itemFactory';
import { createDetailProgressReporter } from './progress';
import type {
  PairWatchlistCandidate,
  PairWatchlistItem,
  PairWatchlistProgress,
} from './types';

const detailRequestsBySlug = new Map<string, Promise<LetterboxdFilmDetails>>();

function fetchFilmDetailsOnce(slug: string): Promise<LetterboxdFilmDetails> {
  const existing = detailRequestsBySlug.get(slug);
  if (existing) return existing;

  const request = scrapeFilm(slug).catch((error) => {
    detailRequestsBySlug.delete(slug);
    throw error;
  });
  detailRequestsBySlug.set(slug, request);
  return request;
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await worker(items[index], index);
    }
  });

  await Promise.all(workers);
  return results;
}

export async function enrichPairCandidates(
  candidates: PairWatchlistCandidate[],
  detailConcurrency: number,
  onItem: ((item: PairWatchlistItem) => void) | undefined,
  onProgress: ((progress: PairWatchlistProgress) => void) | undefined,
  onCandidateSettled?: () => void,
): Promise<PairWatchlistItem[]> {
  if (candidates.length === 0) return [];

  const markProgress = createDetailProgressReporter(candidates.length, onProgress);
  const details = await runWithConcurrency(
    candidates,
    detailConcurrency,
    async ({ slug, source, order, sourceOrder }) => {
      try {
        const details = await fetchFilmDetailsOnce(slug);
        const item = buildEnrichedItem(details, source, { order, sourceOrder });
        onItem?.(item);
        return item;
      } catch {
        return null;
      } finally {
        markProgress();
        onCandidateSettled?.();
      }
    },
  );

  return details.filter((item): item is PairWatchlistItem => item !== null);
}
