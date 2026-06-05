import type { ItemSource, PairWatchlistItem } from '../../services/pairWatchlists';

export type MoodFilter =
  | 'all'
  | 'horror'
  | 'romcom'
  | 'drama'
  | 'comedy'
  | 'thriller'
  | 'scifi'
  | 'animation'
  | 'recent';
export type SourceFilter = 'all' | 'both' | 'userA' | 'userB';
export type SortOption = 'recommended' | 'rating' | 'year-desc' | 'runtime-asc' | 'title';

export interface PairResultsFilters {
  mood: MoodFilter;
  sourceFilter: SourceFilter;
  underOneHundred: boolean;
  highRatedOnly: boolean;
  sort: SortOption;
}

export const MOODS: { id: MoodFilter; label: string; emoji: string }[] = [
  { id: 'all', label: 'Everything', emoji: '✨' },
  { id: 'horror', label: 'Horror', emoji: '🩸' },
  { id: 'romcom', label: 'Rom-Com', emoji: '💌' },
  { id: 'drama', label: 'Drama', emoji: '🎭' },
  { id: 'comedy', label: 'Comedy', emoji: '😄' },
  { id: 'thriller', label: 'Thriller', emoji: '🔪' },
  { id: 'scifi', label: 'Sci-Fi', emoji: '🚀' },
  { id: 'animation', label: 'Animation', emoji: '🎨' },
  { id: 'recent', label: 'Recent', emoji: '🗓️' },
];

export const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'recommended', label: 'Recommended' },
  { id: 'rating', label: 'Top rated' },
  { id: 'year-desc', label: 'Newest' },
  { id: 'runtime-asc', label: 'Shortest' },
  { id: 'title', label: 'A–Z' },
];

const CURRENT_YEAR = new Date().getFullYear();
export const RECENT_THRESHOLD = CURRENT_YEAR - 5;
export const SHORT_RUNTIME_CEILING = 100;
export const HIGH_RATING_THRESHOLD = 4.0;

const SOURCE_PRIORITY: Record<ItemSource, number> = {
  both: 0,
  userA: 1,
  userB: 1,
};

export const DEFAULT_PAIR_RESULTS_FILTERS: PairResultsFilters = {
  mood: 'all',
  sourceFilter: 'both',
  underOneHundred: false,
  highRatedOnly: false,
  sort: 'recommended',
};

export function defaultPairResultsFiltersForItems(
  items: PairWatchlistItem[],
): PairResultsFilters {
  return {
    ...DEFAULT_PAIR_RESULTS_FILTERS,
    sourceFilter: items.length > 0 && !items.some((item) => item.source === 'both')
      ? 'all'
      : 'both',
  };
}

export function hasGenre(item: PairWatchlistItem, pattern: RegExp) {
  return item.genres.some((g) => pattern.test(g));
}

export function filterPairItems(
  items: PairWatchlistItem[],
  filters: PairResultsFilters,
): PairWatchlistItem[] {
  return items.filter((item) => {
    if (
      filters.underOneHundred &&
      item.enriched &&
      (item.runtime ?? Infinity) > SHORT_RUNTIME_CEILING
    ) {
      return false;
    }

    if (
      filters.highRatedOnly &&
      item.enriched &&
      (item.lbRating ?? 0) < HIGH_RATING_THRESHOLD
    ) {
      return false;
    }

    if (
      filters.sourceFilter !== 'all' &&
      item.source !== filters.sourceFilter
    ) {
      return false;
    }

    if (
      filters.mood !== 'all' &&
      filters.mood !== 'recent' &&
      !item.enriched &&
      item.genres.length === 0
    ) {
      return true;
    }

    switch (filters.mood) {
      case 'horror':
        return hasGenre(item, /horror/i);
      case 'romcom':
        return hasGenre(item, /romance/i) && hasGenre(item, /comedy/i);
      case 'drama':
        return hasGenre(item, /drama/i);
      case 'comedy':
        return hasGenre(item, /comedy/i);
      case 'thriller':
        return hasGenre(item, /thriller/i);
      case 'scifi':
        return hasGenre(item, /science fiction|sci-?fi/i);
      case 'animation':
        return hasGenre(item, /animation/i);
      case 'recent':
        if (typeof item.year === 'number') return item.year >= RECENT_THRESHOLD;
        return !item.enriched;
      default:
        return true;
    }
  });
}

export function sortPairItems(
  items: PairWatchlistItem[],
  sort: SortOption,
): PairWatchlistItem[] {
  const copy = [...items];
  copy.sort((a, b) => {
    if (sort === 'recommended') {
      const aOrder = a.order ?? Number.MAX_SAFE_INTEGER;
      const bOrder = b.order ?? Number.MAX_SAFE_INTEGER;
      return aOrder - bOrder ||
        SOURCE_PRIORITY[a.source] - SOURCE_PRIORITY[b.source] ||
        a.slug.localeCompare(b.slug);
    }

    const sourceOrder = SOURCE_PRIORITY[a.source] - SOURCE_PRIORITY[b.source];
    if (sourceOrder !== 0) return sourceOrder;

    switch (sort) {
      case 'rating':
        return (b.lbRating ?? -1) - (a.lbRating ?? -1) ||
          (b.lbRatingCount ?? 0) - (a.lbRatingCount ?? 0) ||
          a.slug.localeCompare(b.slug);
      case 'year-desc':
        return (b.year ?? 0) - (a.year ?? 0) || a.slug.localeCompare(b.slug);
      case 'runtime-asc':
        return (a.runtime ?? 9999) - (b.runtime ?? 9999) || a.slug.localeCompare(b.slug);
      case 'title':
        return a.title.localeCompare(b.title) || a.slug.localeCompare(b.slug);
      default:
        return a.slug.localeCompare(b.slug);
    }
  });
  return copy;
}

export const sortItems = sortPairItems;

export function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`;
  return String(n);
}
