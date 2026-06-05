import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./countryDetection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./countryDetection')>();
  return {
    ...actual,
    getDetectedCountry: () => 'us',
    buildJustWatchSearchUrl: (title: string, year?: number) => {
      const query = [title, year ? String(year) : ''].filter(Boolean).join(' ');
      return `https://www.justwatch.com/us/search?q=${encodeURIComponent(query)}`;
    },
  };
});

vi.mock('./letterboxdScrape', () => {
  class LetterboxdScrapeError extends Error {
    code: 'not-found' | 'private' | 'unknown';
    cause?: unknown;

    constructor(message: string, code: 'not-found' | 'private' | 'unknown' = 'unknown', cause?: unknown) {
      super(message);
      this.name = 'LetterboxdScrapeError';
      this.code = code;
      this.cause = cause;
    }
  }

  return {
    LetterboxdScrapeError,
    getListPageMeta: vi.fn(),
    scrapeFilm: vi.fn(),
    scrapeWatchlist: vi.fn(),
    upscalePoster: vi.fn((url: string | undefined) => url),
  };
});

import * as scrape from './letterboxdScrape';
import { enrichPairCandidates, pairWatchlists } from './pairWatchlists';

const scrapeWatchlistMock = vi.mocked(scrape.scrapeWatchlist);
const scrapeFilmMock = vi.mocked(scrape.scrapeFilm);
const getListPageMetaMock = vi.mocked(scrape.getListPageMeta);

function filmDetails(slug: string, rating = 4.2) {
  return {
    slug,
    title: slug
      .split('-')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' '),
    year: 2021,
    posterUrl: `https://images.test/${slug}.jpg`,
    synopsis: `${slug} synopsis`,
    runtime: 100,
    genres: ['Drama'],
    directors: ['Director'],
    lbRating: rating,
    lbRatingCount: Math.round(rating * 1000),
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((nextResolve) => {
    resolve = nextResolve;
  });
  return { promise, resolve };
}

async function waitForExpectation(assertion: () => void, timeoutMs = 1000): Promise<void> {
  const startedAt = Date.now();
  let lastError: unknown;

  while (Date.now() - startedAt < timeoutMs) {
    try {
      assertion();
      return;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }

  throw lastError;
}

describe('pairWatchlists', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    getListPageMetaMock.mockImplementation((slug: string) => ({
      title: slug
        .split('-')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' '),
      year: 2020,
      posterUrl: `https://images.test/${slug}.jpg`,
    }));
  });

  it('builds ranked shared results and full one-sided stubs without storing derived JustWatch URLs', async () => {
    scrapeWatchlistMock
      .mockResolvedValueOnce(['shared-film', 'only-a'])
      .mockResolvedValueOnce(['shared-film', 'only-b']);

    scrapeFilmMock.mockImplementation(async (slug: string) => (
      filmDetails(slug, 4.2)
    ));

    const emittedItems: unknown[] = [];
    const streamed: string[] = [];

    const result = await pairWatchlists('alice', 'bob', {
      onStubs(items) {
        emittedItems.push(...items);
      },
      onItem(item) {
        streamed.push(item.slug);
      },
    });

    expect(result.counts.overlap).toBe(1);
    expect(result.counts.userAOnly).toBe(1);
    expect(result.counts.userBOnly).toBe(1);
    expect(result.counts.filtered).toBe(3);
    expect(result.counts.enriched).toBe(1);
    expect(result.items.map((item) => item.slug)).toEqual(['shared-film', 'only-a', 'only-b']);
    expect(result.items.map((item) => item.enriched)).toEqual([true, false, false]);
    expect(streamed).toEqual([]);
    expect(emittedItems).toHaveLength(3);
    expect('justwatchUrl' in result.items[0]).toBe(false);
    expect(scrapeFilmMock).toHaveBeenCalledTimes(1);
    expect(scrapeFilmMock).toHaveBeenCalledWith('shared-film');
  });

  it('emits first results after the first shared batch and streams remaining shared matches', async () => {
    const shared = Array.from({ length: 41 }, (_, index) => `shared-${index + 1}`);
    const finalShared = deferred<ReturnType<typeof filmDetails>>();
    scrapeWatchlistMock
      .mockResolvedValueOnce(shared)
      .mockResolvedValueOnce(shared);
    scrapeFilmMock.mockImplementation((slug: string) => {
      if (slug === 'shared-41') return finalShared.promise;
      const index = Number(slug.split('-')[1]);
      return Promise.resolve(filmDetails(slug, 5 - index / 100));
    });

    const onStubs = vi.fn();
    const streamed: string[] = [];
    let resolved = false;

    const resultPromise = pairWatchlists('alice', 'bob', {
      onStubs,
      onItem(item) {
        streamed.push(item.slug);
      },
    }).then((result) => {
      resolved = true;
      return result;
    });

    await waitForExpectation(() => {
      expect(onStubs).toHaveBeenCalledTimes(1);
    });

    const [initialItems, counts] = onStubs.mock.calls[0] as [
      Awaited<ReturnType<typeof pairWatchlists>>['items'],
      Awaited<ReturnType<typeof pairWatchlists>>['counts'],
    ];
    expect(counts.enriched).toBe(40);
    expect(initialItems).toHaveLength(41);
    expect(initialItems.slice(0, 40).every((item) => item.enriched)).toBe(true);
    expect(initialItems[40]).toMatchObject({
      slug: 'shared-41',
      source: 'both',
      enriched: false,
      order: 40,
      sourceOrder: 40,
    });
    expect(streamed).toEqual([]);
    expect(resolved).toBe(false);

    finalShared.resolve(filmDetails('shared-41', 4.9));
    const result = await resultPromise;

    expect(streamed).toEqual(['shared-41']);
    expect(result.items[40]).toMatchObject({
      slug: 'shared-41',
      source: 'both',
      enriched: true,
      order: 40,
      sourceOrder: 40,
    });
    expect(result.performance).toMatchObject({
      detailFetchesBeforeFirstRender: 40,
      backgroundSharedFetches: 1,
    });
    expect(resolved).toBe(true);
  });

  it('dedupes concurrent detail requests by slug', async () => {
    scrapeFilmMock.mockResolvedValue(filmDetails('dedupe-film', 4.5));

    const [bothItems, oneSidedItems] = await Promise.all([
      enrichPairCandidates(
        [{ slug: 'dedupe-film', source: 'both', order: 0 }],
        3,
        undefined,
        undefined,
      ),
      enrichPairCandidates(
        [{ slug: 'dedupe-film', source: 'userA', order: 1 }],
        3,
        undefined,
        undefined,
      ),
    ]);

    expect(scrapeFilmMock).toHaveBeenCalledTimes(1);
    expect(bothItems[0]).toMatchObject({ slug: 'dedupe-film', source: 'both', order: 0 });
    expect(oneSidedItems[0]).toMatchObject({ slug: 'dedupe-film', source: 'userA', order: 1 });
  });

  it('returns full one-sided stubs when there are no shared films', async () => {
    scrapeWatchlistMock
      .mockResolvedValueOnce(['film-a'])
      .mockResolvedValueOnce(['film-b']);

    const onStubs = vi.fn();

    const result = await pairWatchlists('alice', 'bob', {
      onStubs,
    });

    expect(onStubs).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({ slug: 'film-a', source: 'userA', enriched: false }),
      expect.objectContaining({ slug: 'film-b', source: 'userB', enriched: false }),
    ]), {
      watchlistA: 1,
      watchlistB: 1,
      overlap: 0,
      userAOnly: 1,
      userBOnly: 1,
      filtered: 2,
      enriched: 0,
    });
    expect(result.items.map((item) => item.slug)).toEqual(['film-a', 'film-b']);
    expect(result.counts.filtered).toBe(2);
    expect(scrapeFilmMock).not.toHaveBeenCalled();
  });

  it('fails fast with a friendly error for unknown usernames', async () => {
    scrapeWatchlistMock.mockRejectedValueOnce(
      new scrape.LetterboxdScrapeError('Letterboxd returned 404', 'not-found'),
    );
    scrapeWatchlistMock.mockResolvedValueOnce(['shared-film']);

    await expect(pairWatchlists('nouser', 'other')).rejects.toMatchObject({
      name: 'PairWatchlistError',
      message: "Couldn't find @nouser on Letterboxd. Check the username and try again.",
    });
  });

  it('rejects invalid username format before any scraping', async () => {
    await expect(pairWatchlists('a', 'bob')).rejects.toMatchObject({
      name: 'PairWatchlistError',
      message: expect.stringMatching(/at least 2/),
    });
    // scrapeWatchlist should never have been called
    expect(scrapeWatchlistMock).not.toHaveBeenCalled();
  });
});
