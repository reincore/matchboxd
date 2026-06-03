import { useCallback, useMemo, useState } from 'react';
import {
  getCountryOverride,
  getDetectedCountry,
  setCountryOverride,
} from '../../../services/countryDetection';
import { trackEvent } from '../../../services/analytics';
import {
  DEFAULT_PAIR_RESULTS_FILTERS,
  filterPairItems,
  sortPairItems,
  type MoodFilter,
  type PairResultsFilters,
  type SortOption,
  type SourceFilter,
} from '../filters';
import type { PairWatchlistItem } from '../../../services/pairWatchlists';

function trackFilterChange(filterName: string, filterValue: string | boolean): void {
  trackEvent('results_filter_changed', {
    route: 'pair-results',
    filter_name: filterName,
    filter_value: String(filterValue),
  });
}

export function usePairResultsState(items: PairWatchlistItem[]) {
  const [filters, setFilters] = useState<PairResultsFilters>(DEFAULT_PAIR_RESULTS_FILTERS);
  const [country, setCountry] = useState(getDetectedCountry);
  const [hasCountryOverride, setHasCountryOverride] = useState(
    () => getCountryOverride() !== null,
  );

  const setMood = useCallback((mood: MoodFilter) => {
    trackFilterChange('mood', mood);
    setFilters((current) => ({ ...current, mood }));
  }, []);

  const setSourceFilter = useCallback((sourceFilter: SourceFilter) => {
    trackFilterChange('source_filter', sourceFilter);
    setFilters((current) => ({ ...current, sourceFilter }));
  }, []);

  const setUnderOneHundred = useCallback((underOneHundred: boolean) => {
    trackFilterChange('under_one_hundred', underOneHundred);
    setFilters((current) => ({ ...current, underOneHundred }));
  }, []);

  const setHighRatedOnly = useCallback((highRatedOnly: boolean) => {
    trackFilterChange('high_rated_only', highRatedOnly);
    setFilters((current) => ({ ...current, highRatedOnly }));
  }, []);

  const setSort = useCallback((sort: SortOption) => {
    trackFilterChange('sort', sort);
    setFilters((current) => ({ ...current, sort }));
  }, []);

  const clearFilters = useCallback(() => {
    trackFilterChange('all_filters', 'reset');
    setFilters(DEFAULT_PAIR_RESULTS_FILTERS);
  }, []);

  const updateCountry = useCallback((code: string | null) => {
    trackFilterChange('country', code ?? 'auto');
    setCountryOverride(code);
    setCountry(getDetectedCountry());
    setHasCountryOverride(getCountryOverride() !== null);
  }, []);

  const filteredItems = useMemo(
    () => sortPairItems(filterPairItems(items, filters), filters.sort),
    [filters, items],
  );

  return {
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
  };
}
