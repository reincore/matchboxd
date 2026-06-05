import { motion, LayoutGroup } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSession } from '../../app/SessionContext';
import { Footer } from '../../components/Footer';
import { Header } from '../../components/Header';
import { MiniSpinner } from '../../components/MiniSpinner';
import { StepShell } from '../../components/StepShell';
import { Button } from '../../components/Button';
import { StatusPanel } from '../../components/ui/StatusPanel';
import { trackEvent } from '../../services/analytics';
import {
  markRuntime,
  measureDuration,
  nowMs,
  trackPerformanceMetric,
} from '../../services/performanceMetrics';
import { FilterBar } from './components/FilterBar';
import { FilmRow } from './components/FilmRow';
import { EmptyState } from './components/EmptyState';
import { usePairResultsState } from './hooks/usePairResultsState';
import { useVisibleItemEnrichment } from './hooks/useVisibleItemEnrichment';

const RESULTS_PAGE_SIZE = 40;

export function PairResultsPage() {
  const {
    pairResult, streamingItems, isEnriching, pairCounts,
    userA, userB, setStep, reset, replacePairingItem,
  } = useSession();
  const [visibleCount, setVisibleCount] = useState(RESULTS_PAGE_SIZE);
  const resultsTopRef = useRef<HTMLDivElement | null>(null);
  const hasMountedRef = useRef(false);
  const firstStubsTrackedRef = useRef(false);
  const firstVisibleTrackedRef = useRef(false);
  const loadMoreStartedAtRef = useRef<number | null>(null);

  const items = pairResult ? pairResult.items : streamingItems;
  const counts = pairResult ? pairResult.counts : pairCounts;
  const {
    filters,
    filteredItems,
    country,
    hasCountryOverride,
    setMood,
    setSourceFilter,
    setUnderOneHundred,
    setHighRatedOnly,
    setSort,
    clearFilters,
    updateCountry,
  } = usePairResultsState(items);
  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount],
  );
  const sourceCounts = useMemo(() => {
    const next = { all: items.length, both: 0, userA: 0, userB: 0 };
    for (const item of items) {
      next[item.source] += 1;
    }
    return next;
  }, [items]);
  const enrichedSharedCount = items.filter((item) => (
    item.source === 'both' && item.enriched
  )).length;
  const remainingSharedCount = Math.max((counts?.overlap ?? 0) - enrichedSharedCount, 0);
  const hasMoreResults = visibleItems.length < filteredItems.length;
  const detailDependentFilterActive =
    filters.underOneHundred ||
    filters.highRatedOnly ||
    filters.mood !== 'all';

  useVisibleItemEnrichment(visibleItems, replacePairingItem, items.length > 0);

  useEffect(() => {
    if (items.length === 0 || firstStubsTrackedRef.current) return;

    firstStubsTrackedRef.current = true;
    markRuntime('first_stubs_rendered');
  }, [items.length]);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    setVisibleCount(RESULTS_PAGE_SIZE);
    resultsTopRef.current?.scrollIntoView?.({ block: 'start' });
  }, [
    filters.highRatedOnly,
    filters.mood,
    filters.sort,
    filters.sourceFilter,
    filters.underOneHundred,
  ]);

  useEffect(() => {
    if (visibleItems.length === 0 || firstVisibleTrackedRef.current) return;

    firstVisibleTrackedRef.current = true;
    markRuntime('first_visible_results_rendered');
    trackPerformanceMetric('first_visible_results_rendered', {
      route: 'pair-results',
      visible_count: visibleItems.length,
      filtered_count: filteredItems.length,
      candidate_count: items.length,
      overlap_count: counts?.overlap ?? 0,
      user_a_only_count: counts?.userAOnly ?? 0,
      user_b_only_count: counts?.userBOnly ?? 0,
    });
  }, [counts, filteredItems.length, items.length, visibleItems.length]);

  useEffect(() => {
    if (loadMoreStartedAtRef.current === null) return;

    const startedAt = loadMoreStartedAtRef.current;
    loadMoreStartedAtRef.current = null;
    markRuntime('load_more_completed');
    trackPerformanceMetric('load_more_completed', {
      route: 'pair-results',
      duration_ms: measureDuration(startedAt),
      visible_count: visibleItems.length,
      filtered_count: filteredItems.length,
      candidate_count: items.length,
    });
  }, [filteredItems.length, items.length, visibleItems.length]);

  const restartFromResults = () => {
    trackEvent('restart_clicked', { route: 'pair-results' });
    reset();
  };
  const loadMore = () => {
    loadMoreStartedAtRef.current = nowMs();
    markRuntime('load_more_clicked');
    setVisibleCount((current) => Math.min(current + RESULTS_PAGE_SIZE, filteredItems.length));
  };

  if (!counts && items.length === 0) {
    return (
      <StepShell>
        <Header onRestart={restartFromResults} />
        <main id="main" className="flex flex-1 items-center justify-center px-4">
          <StatusPanel
            align="center"
            title="No results loaded."
            description="Start a fresh pairing run to build a shortlist."
            actions={<Button onClick={() => setStep('landing')}>Back to start</Button>}
          />
        </main>
      </StepShell>
    );
  }

  return (
    <StepShell padded={false}>
      <Header onRestart={restartFromResults} />
      <main id="main" className="flex-1 px-4 pb-12 sm:px-6">
        <div className="max-w-5xl xl:max-w-6xl mx-auto w-full">
          <div ref={resultsTopRef} className="mb-6 pt-2">
            <div className="text-xs xl:text-[13px] uppercase tracking-[0.22em] text-ink-400 mb-2">
              shortlist
            </div>
            <h1 className="font-display text-3xl sm:text-4xl xl:text-5xl leading-tight mb-2">
              @{userA} <span className="text-ink-500">×</span> @{userB}
            </h1>
            <p className="text-ink-300 text-sm xl:text-base leading-relaxed">
              {counts ? (
                <>
                  <span className="text-ink-100 font-medium">
                    {counts.overlap}
                  </span>{' '}
                  shared film{counts.overlap === 1 ? '' : 's'}
                  {' '}from{' '}
                  <span className="text-ink-200">
                    {counts.watchlistA}
                  </span>{' '}
                  &{' '}
                  <span className="text-ink-200">
                    {counts.watchlistB}
                  </span>{' '}
                  watchlist entries.
                  {isEnriching && remainingSharedCount > 0 && (
                    <span className="text-accent-soft ml-1">
                      Polishing the rest of the mutual list ({enrichedSharedCount}/{counts.overlap})…
                    </span>
                  )}
                  {counts.overlap === 0 && (
                    <span className="text-ink-400 ml-1">
                      Showing films from either watchlist instead.
                    </span>
                  )}
                </>
              ) : null}
            </p>
          </div>

          {items.length > 0 && (
            <FilterBar
              mood={filters.mood}
              onMoodChange={setMood}
              sourceFilter={filters.sourceFilter}
              onSourceFilterChange={setSourceFilter}
              underOneHundred={filters.underOneHundred}
              onUnderOneHundredChange={setUnderOneHundred}
              highRatedOnly={filters.highRatedOnly}
              onHighRatedOnlyChange={setHighRatedOnly}
              sort={filters.sort}
              onSortChange={setSort}
              visibleCount={visibleItems.length}
              totalCount={filteredItems.length}
              sourceCounts={sourceCounts}
              userA={userA}
              userB={userB}
              country={country}
              hasCountryOverride={hasCountryOverride}
              onCountryChange={updateCountry}
            />
          )}

          {filteredItems.length === 0 ? (
            <EmptyState
              hasAny={items.length > 0}
              onClear={clearFilters}
            />
          ) : (
            <>
              {detailDependentFilterActive && (
                <div className="mt-4 rounded-lg border border-ink-800 bg-ink-900/50 px-3 py-2 text-sm text-ink-400">
                  Some unloaded films may match after loading more.
                </div>
              )}
              <LayoutGroup>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4 xl:gap-5 mt-6">
                  {visibleItems.map((item, index) => (
                    <motion.li
                      key={item.slug}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        layout: { duration: 0.3, ease: [0.2, 0.8, 0.2, 1] },
                        opacity: { duration: 0.25 },
                        y: { duration: 0.25 },
                      }}
                    >
                      <FilmRow
                        item={item}
                        userA={userA}
                        userB={userB}
                        country={country}
                        position={index + 1}
                      />
                    </motion.li>
                  ))}
                </ul>
              </LayoutGroup>
              {isEnriching && remainingSharedCount > 0 && (
                <div className="flex items-center justify-center gap-2 py-6 text-ink-400 text-sm">
                  <MiniSpinner />
                  Polishing the rest of the mutual list… {enrichedSharedCount} of {counts?.overlap ?? 0}
                </div>
              )}
              {hasMoreResults && (
                <div className="flex justify-center pt-6">
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={loadMore}
                  >
                    Load {Math.min(RESULTS_PAGE_SIZE, filteredItems.length - visibleItems.length)} more
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </main>
      <Footer />
    </StepShell>
  );
}
