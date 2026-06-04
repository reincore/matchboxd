// Pair-watchlists is the beating heart of the simplified Matchboxd flow.
//
// Given two Letterboxd usernames, we:
//   1. Scrape each user's public watchlist (every page).
//   2. Intersect → enrich/rank shared matches before first results.
//   3. Build one-sided stubs from list-page metadata for visible-page enrichment.
//
// The whole thing is done client-side via a CORS proxy.

import {
  LetterboxdScrapeError,
  scrapeWatchlist,
} from './letterboxdScrape';
import { validateLetterboxdUsername } from '../utils/slug';
import { enrichPairCandidates } from './pairWatchlists/enrichment';
import { buildStubItem } from './pairWatchlists/itemFactory';
import {
  markRuntime,
  measureDuration,
  nowMs,
  trackPerformanceMetric,
} from './performanceMetrics';
import {
  createWatchlistProgressReporter,
  reportDone,
  reportIntersection,
  reportWatchlistStart,
} from './pairWatchlists/progress';
import {
  interleaveCandidatesForDisplay,
  selectPairCandidates,
} from './pairWatchlists/selection';
import {
  PairWatchlistError,
  type PairWatchlistCandidate,
  type PairWatchlistItem,
  type PairWatchlistResult,
  type PairWatchlistsOptions,
} from './pairWatchlists/types';
export { PairWatchlistError } from './pairWatchlists/types';
export { enrichPairCandidates } from './pairWatchlists/enrichment';
export type {
  ItemSource,
  PairWatchlistCandidate,
  PairWatchlistCounts,
  PairWatchlistItem,
  PairWatchlistProgress,
  PairWatchlistResult,
  PairWatchlistsOptions,
} from './pairWatchlists/types';

function watchlistErrorMessage(username: string, err: unknown): string {
  if (err instanceof LetterboxdScrapeError) {
    if (err.code === 'not-found') {
      return `Couldn't find @${username} on Letterboxd. Check the username and try again.`;
    }
    if (err.code === 'private') {
      return `@${username}'s watchlist is set to private. They need to make it public in their Letterboxd settings.`;
    }
  }

  return `Couldn't read @${username}'s public watchlist. Make sure the profile exists, the watchlist is public, and the proxy isn't being rate-limited.`;
}

function compareSharedRank(a: PairWatchlistItem, b: PairWatchlistItem): number {
  return (b.lbRating ?? -1) - (a.lbRating ?? -1) ||
    (b.lbRatingCount ?? 0) - (a.lbRatingCount ?? 0) ||
    (a.sourceOrder ?? 0) - (b.sourceOrder ?? 0) ||
    a.slug.localeCompare(b.slug);
}

function rankSharedItems(items: PairWatchlistItem[]): PairWatchlistItem[] {
  return [...items]
    .sort(compareSharedRank)
    .map((item, index) => ({ ...item, order: index }));
}

function buildOneSidedStubs(
  userACandidates: PairWatchlistCandidate[],
  userBCandidates: PairWatchlistCandidate[],
  startOrder: number,
): PairWatchlistItem[] {
  return interleaveCandidatesForDisplay(userACandidates, userBCandidates, startOrder)
    .map(({ slug, source, order, sourceOrder }) => (
      buildStubItem(slug, source, { order, sourceOrder })
    ));
}

/** Build the list of films both users want to see. */
export async function pairWatchlists(
  userA: string,
  userB: string,
  opts: PairWatchlistsOptions = {},
): Promise<PairWatchlistResult> {
  const {
    onProgress,
    onStubs,
    maxWatchlistPages = 25,
    detailConcurrency = 3,
  } = opts;

  const runStartedAt = nowMs();
  const scrapeStartedAt = nowMs();
  markRuntime('scraping_started');

  const cleanA = userA.trim().replace(/^@/, '').toLowerCase();
  const cleanB = userB.trim().replace(/^@/, '').toLowerCase();
  const errA = validateLetterboxdUsername(cleanA);
  if (errA) throw new PairWatchlistError(errA);
  const errB = validateLetterboxdUsername(cleanB);
  if (errB) throw new PairWatchlistError(errB);
  if (cleanA === cleanB) {
    throw new PairWatchlistError(
      "Those usernames are identical — enter both people's Letterboxd handles.",
    );
  }

  reportWatchlistStart(onProgress, cleanA, cleanB);
  const { reportUserA, reportUserB } = createWatchlistProgressReporter(onProgress);
  let listA: string[];
  let listB: string[];
  try {
    [listA, listB] = await Promise.all([
      scrapeWatchlist(cleanA, maxWatchlistPages, (p) => {
        reportUserA(p);
      }).catch((err) => {
        throw new PairWatchlistError(watchlistErrorMessage(cleanA, err), err);
      }),
      scrapeWatchlist(cleanB, maxWatchlistPages, (p) => {
        reportUserB(p);
      }).catch((err) => {
        throw new PairWatchlistError(watchlistErrorMessage(cleanB, err), err);
      }),
    ]);
  } catch (err) {
    if (err instanceof PairWatchlistError) throw err;
    throw new PairWatchlistError(
      'Couldn’t read one or both watchlists. The proxy may be rate-limited — try again in a minute.',
      err,
    );
  }
  const scrapeDurationMs = measureDuration(scrapeStartedAt);
  const selectionStartedAt = nowMs();
  markRuntime('candidate_selection_started');
  if (listA.length === 0) {
    throw new PairWatchlistError(
      `Couldn't read @${cleanA}'s watchlist. Make sure the profile exists and the watchlist is set to public in their Letterboxd privacy settings.`,
    );
  }
  if (listB.length === 0) {
    throw new PairWatchlistError(
      `Couldn't read @${cleanB}'s watchlist. Make sure the profile exists and the watchlist is set to public in their Letterboxd privacy settings.`,
    );
  }

  const {
    candidates,
    overlapCandidates,
    userACandidates,
    userBCandidates,
    counts,
  } = selectPairCandidates(listA, listB);
  const selectionDurationMs = measureDuration(selectionStartedAt);
  reportIntersection(onProgress, counts.overlap);

  if (candidates.length === 0) {
    reportDone(onProgress);
    return { items: [], userA: cleanA, userB: cleanB, counts };
  }

  const sharedRankingStartedAt = nowMs();
  markRuntime('shared_ranking_started');
  const sharedItems = overlapCandidates.length > 0
    ? await enrichPairCandidates(
      overlapCandidates,
      detailConcurrency,
      undefined,
      onProgress,
    )
    : [];
  const enrichedSharedBySlug = new Map(sharedItems.map((item) => [item.slug, item]));
  const sharedItemsWithFallbacks = overlapCandidates.map((candidate) => (
    enrichedSharedBySlug.get(candidate.slug) ??
    buildStubItem(candidate.slug, 'both', {
      order: candidate.order,
      sourceOrder: candidate.sourceOrder,
    })
  ));
  const rankedSharedItems = rankSharedItems(sharedItemsWithFallbacks);
  const oneSidedStubs = buildOneSidedStubs(
    userACandidates,
    userBCandidates,
    rankedSharedItems.length,
  );
  const items = [...rankedSharedItems, ...oneSidedStubs];
  counts.enriched = rankedSharedItems.filter((item) => item.enriched).length;
  const sharedRankingDurationMs = measureDuration(sharedRankingStartedAt);

  markRuntime('shared_ranking_completed');
  markRuntime('first_stubs_ready');
  onStubs?.(items, counts);
  trackPerformanceMetric('pairing_pipeline', {
    route: 'pair-loading',
    scrape_duration_ms: scrapeDurationMs,
    candidate_selection_duration_ms: selectionDurationMs,
    shared_ranking_duration_ms: sharedRankingDurationMs,
    total_duration_to_first_results_ms: measureDuration(runStartedAt),
    candidate_count: items.length,
    overlap_count: counts.overlap,
    user_a_only_count: counts.userAOnly,
    user_b_only_count: counts.userBOnly,
    detail_fetches_before_first_render: overlapCandidates.length,
  });

  reportDone(onProgress);

  return { items, userA: cleanA, userB: cleanB, counts };
}
