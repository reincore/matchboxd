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
  createFirstResultsProgressReporter,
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

const FIRST_RESULTS_SHARED_LIMIT = 40;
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

function buildSharedStubs(
  candidates: PairWatchlistCandidate[],
  startOrder: number,
): PairWatchlistItem[] {
  return candidates.map((candidate, index) => (
    buildStubItem(candidate.slug, 'both', {
      order: startOrder + index,
      sourceOrder: candidate.sourceOrder,
    })
  ));
}

function candidatesFromItems(items: PairWatchlistItem[]): PairWatchlistCandidate[] {
  return items.map(({ slug, source, order, sourceOrder }) => ({
    slug,
    source,
    order,
    sourceOrder,
  }));
}

function replaceItemsBySlug(
  items: PairWatchlistItem[],
  replacements: PairWatchlistItem[],
): PairWatchlistItem[] {
  if (replacements.length === 0) return items;

  const replacementBySlug = new Map(replacements.map((item) => [item.slug, item]));
  return items.map((item) => replacementBySlug.get(item.slug) ?? item);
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

  const firstResultsStartedAt = nowMs();
  markRuntime('shared_ranking_started');
  markRuntime('first_results_preparation_started');
  const initialSharedCandidates = overlapCandidates.slice(0, FIRST_RESULTS_SHARED_LIMIT);
  const remainingSharedCandidates = overlapCandidates.slice(FIRST_RESULTS_SHARED_LIMIT);
  const reportFirstResultsProgress = initialSharedCandidates.length > 0
    ? createFirstResultsProgressReporter(
      initialSharedCandidates.length,
      onProgress,
    )
    : () => undefined;
  const initialSharedItems = initialSharedCandidates.length > 0
    ? await enrichPairCandidates(
      initialSharedCandidates,
      detailConcurrency,
      undefined,
      undefined,
      reportFirstResultsProgress,
    )
    : [];
  const enrichedSharedBySlug = new Map(initialSharedItems.map((item) => [item.slug, item]));
  const initialSharedItemsWithFallbacks = initialSharedCandidates.map((candidate) => (
    enrichedSharedBySlug.get(candidate.slug) ??
    buildStubItem(candidate.slug, 'both', {
      order: candidate.order,
      sourceOrder: candidate.sourceOrder,
    })
  ));
  const rankedInitialSharedItems = rankSharedItems(initialSharedItemsWithFallbacks);
  const remainingSharedStubs = buildSharedStubs(
    remainingSharedCandidates,
    rankedInitialSharedItems.length,
  );
  const oneSidedStubs = buildOneSidedStubs(
    userACandidates,
    userBCandidates,
    rankedInitialSharedItems.length + remainingSharedStubs.length,
  );
  const initialItems = [
    ...rankedInitialSharedItems,
    ...remainingSharedStubs,
    ...oneSidedStubs,
  ];
  const initialCounts = {
    ...counts,
    enriched: rankedInitialSharedItems.filter((item) => item.enriched).length,
  };
  const firstResultsReadyMs = measureDuration(runStartedAt);
  const sharedRankingDurationMs = measureDuration(firstResultsStartedAt);

  markRuntime('shared_ranking_completed');
  markRuntime('first_stubs_ready');
  markRuntime('first_results_ready');
  onStubs?.(initialItems, initialCounts);
  trackPerformanceMetric('pairing_pipeline', {
    route: 'pair-loading',
    scrape_duration_ms: scrapeDurationMs,
    candidate_selection_duration_ms: selectionDurationMs,
    shared_ranking_duration_ms: sharedRankingDurationMs,
    first_results_ready_ms: firstResultsReadyMs,
    candidate_count: initialItems.length,
    overlap_count: counts.overlap,
    user_a_only_count: counts.userAOnly,
    user_b_only_count: counts.userBOnly,
    detail_fetches_before_first_render: initialSharedCandidates.length,
    background_shared_fetches: remainingSharedCandidates.length,
  });

  const backgroundSharedItems = await enrichPairCandidates(
    candidatesFromItems(remainingSharedStubs),
    detailConcurrency,
    opts.onItem,
    undefined,
  );
  const finalItems = replaceItemsBySlug(initialItems, backgroundSharedItems);
  const finalCounts = {
    ...counts,
    enriched: finalItems.filter((item) => item.enriched).length,
  };

  reportDone(onProgress);

  return {
    items: finalItems,
    userA: cleanA,
    userB: cleanB,
    counts: finalCounts,
    performance: {
      firstResultsReadyMs,
      detailFetchesBeforeFirstRender: initialSharedCandidates.length,
      backgroundSharedFetches: remainingSharedCandidates.length,
    },
  };
}
