// @vitest-environment happy-dom

import type { ReactNode } from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { App } from './App';
import { SessionProvider, useSession } from './app/SessionContext';
import { LandingPage } from './features/onboarding/LandingPage';
import { PairLoadingPage } from './features/pair/PairLoadingPage';
import { PairResultsPage } from './features/pair/PairResultsPage';
import { PairWatchlistError } from './services/pairWatchlists';

const pairWatchlistsMock = vi.hoisted(() => vi.fn());
const enrichPairCandidatesMock = vi.hoisted(() => vi.fn(async () => []));
const trackEventMock = vi.hoisted(() => vi.fn());

vi.mock('framer-motion', async () => {
  const React = await import('react');

  function createMotionElement(tag: string) {
    return function MotionElement({
      children,
      initial: _initial,
      animate: _animate,
      exit: _exit,
      transition: _transition,
      layout: _layout,
      ...props
    }: Record<string, unknown> & { children?: React.ReactNode }) {
      return React.createElement(tag, props, children);
    };
  }

  const motion = new Proxy(
    {},
    {
      get: (_target, key) => createMotionElement(typeof key === 'string' ? key : 'div'),
    },
  );

  return {
    AnimatePresence: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    LayoutGroup: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    motion,
  };
});

vi.mock('./services/pairWatchlists', async () => {
  const actual = await vi.importActual<typeof import('./services/pairWatchlists')>(
    './services/pairWatchlists',
  );
  return {
    ...actual,
    enrichPairCandidates: enrichPairCandidatesMock,
    pairWatchlists: pairWatchlistsMock,
  };
});

vi.mock('./services/analytics', () => ({
  trackEvent: trackEventMock,
}));

interface RenderedTree {
  container: HTMLDivElement;
  cleanup: () => void;
}

function makeItem(
  slug: string,
  title: string,
  source: 'both' | 'userA' | 'userB' = 'both',
) {
  return {
    slug,
    title,
    year: 2023,
    posterUrl: `https://images.test/${slug}.jpg`,
    synopsis: `${title} synopsis`,
    runtime: 101,
    genres: ['Drama'],
    directors: ['Director'],
    lbRating: 4.3,
    lbRatingCount: 2400,
    letterboxdUrl: `https://letterboxd.com/film/${slug}/`,
    source,
    enriched: true,
  };
}

function makeStub(item: ReturnType<typeof makeItem>) {
  return {
    ...item,
    genres: [],
    directors: [],
    synopsis: undefined,
    runtime: undefined,
    lbRating: undefined,
    lbRatingCount: undefined,
    enriched: false,
  };
}

function makeResult(userA: string, userB: string, items: ReturnType<typeof makeItem>[]) {
  const userAOnly = items.filter((item) => item.source === 'userA').length;
  const userBOnly = items.filter((item) => item.source === 'userB').length;
  const overlap = items.filter((item) => item.source === 'both').length;

  return {
    items,
    counts: {
      watchlistA: 12,
      watchlistB: 14,
      overlap,
      userAOnly,
      userBOnly,
      filtered: items.length,
      enriched: items.filter((item) => item.enriched).length,
    },
    userA,
    userB,
  };
}

async function renderElement(element: ReactNode): Promise<RenderedTree> {
  const container = document.createElement('div');
  document.body.innerHTML = '';
  document.body.appendChild(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(element);
  });

  return {
    container,
    cleanup: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

async function renderApp(): Promise<RenderedTree> {
  return renderElement(<App />);
}

async function waitFor(assertion: () => void, timeoutMs = 2000): Promise<void> {
  const startedAt = Date.now();
  let lastError: unknown;

  while (Date.now() - startedAt < timeoutMs) {
    try {
      assertion();
      return;
    } catch (error) {
      lastError = error;
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
    }
  }

  throw lastError;
}

async function click(element: Element): Promise<void> {
  await act(async () => {
    Simulate.click(element);
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((nextResolve) => {
    resolve = nextResolve;
  });
  return { promise, resolve };
}

function seedSession(userA: string, userB: string) {
  localStorage.setItem(
    'matchboxd:session:v2',
    JSON.stringify({ userA, userB, step: 'landing' }),
  );
}

async function submitPrefilledLanding(container: HTMLElement): Promise<void> {
  const submitButton = container.querySelector<HTMLButtonElement>('button[type="submit"]');
  const form = container.querySelector('form');
  if (!submitButton) {
    throw new Error('Expected landing submit button to exist');
  }
  if (!form) {
    throw new Error('Expected landing form to exist');
  }

  await waitFor(() => {
    expect(submitButton.disabled).toBe(false);
  });

  await act(async () => {
    Simulate.submit(form);
  });
}

function SessionHarness() {
  const { step, setStep, setUsernames } = useSession();

  return (
    <>
      <button
        type="button"
        id="run-alice"
        onClick={() => {
          setUsernames('alice', 'bob');
          setStep('pair-loading');
        }}
      >
        Run Alice
      </button>
      <button
        type="button"
        id="run-charlie"
        onClick={() => {
          setUsernames('charlie', 'dana');
          setStep('pair-loading');
        }}
      >
        Run Charlie
      </button>

      {step === 'landing' && <LandingPage />}
      {step === 'pair-loading' && <PairLoadingPage />}
      {step === 'pair-results' && <PairResultsPage />}
    </>
  );
}

describe('Matchboxd app flow', () => {
  let currentRender: RenderedTree | null = null;

  beforeEach(() => {
    pairWatchlistsMock.mockReset();
    enrichPairCandidatesMock.mockClear();
    trackEventMock.mockReset();
    localStorage.clear();
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean })
      .IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(() => {
    currentRender?.cleanup();
    currentRender = null;
  });

  it('renders a single main landmark and a working skip link on landing', async () => {
    currentRender = await renderApp();

    expect(document.querySelectorAll('main')).toHaveLength(1);
    const skipLink = currentRender.container.querySelector('a[href="#main"]');
    expect(skipLink).not.toBeNull();
    expect(currentRender.container.querySelector('main#main')).not.toBeNull();
  });

  it('flows from landing to results after a valid submit', async () => {
    const result = makeResult('alice', 'bob', [makeItem('shared-film', 'Shared Film')]);

    pairWatchlistsMock.mockImplementation(async (_userA, _userB, options) => {
      options?.onStubs?.(result.items.map(makeStub), result.counts);
      result.items.forEach((item) => options?.onItem?.(item));
      return result;
    });

    seedSession('alice', 'bob');
    currentRender = await renderApp();
    await submitPrefilledLanding(currentRender.container);

    await waitFor(() => {
      expect(currentRender?.container.textContent).toContain('@alice');
      expect(currentRender?.container.textContent).toContain('Shared Film');
      expect(document.querySelectorAll('main')).toHaveLength(1);
    });

    await waitFor(() => {
      expect(trackEventMock).toHaveBeenCalledWith('pair_start', { route: 'landing' });
      expect(trackEventMock).toHaveBeenCalledWith('pair_success', expect.objectContaining({
        route: 'pair-loading',
        overlap_count: 1,
        watchlist_a_count: 12,
        watchlist_b_count: 14,
        candidate_count: 1,
        user_a_only_count: 0,
        user_b_only_count: 0,
        duration_ms: expect.any(Number),
      }));
    });

    expect(JSON.stringify(trackEventMock.mock.calls)).not.toContain('alice');
    expect(JSON.stringify(trackEventMock.mock.calls)).not.toContain('bob');
  });

  it('uses clear first-match preparation copy while loading', async () => {
    pairWatchlistsMock.mockImplementation((_userA, _userB, options) => {
      options?.onProgress?.({
        stage: 'first-results',
        message: 'Preparing your first mutual matches… 12/40',
        detailsLoaded: 12,
        detailsTotal: 40,
      });
      return new Promise(() => undefined);
    });

    seedSession('alice', 'bob');
    currentRender = await renderApp();
    await submitPrefilledLanding(currentRender.container);

    await waitFor(() => {
      expect(currentRender?.container.textContent).toContain('Preparing your first mutual matches… 12/40');
      expect(currentRender?.container.textContent).toContain('ranking mutual matches');
      expect(currentRender?.container.textContent).not.toContain('loading posters');
    });
  });

  it('shows first results before background shared enrichment finishes', async () => {
    const result = makeResult('alice', 'bob', [makeItem('shared-film', 'Shared Film')]);
    const backgroundCompletion = deferred<typeof result>();

    pairWatchlistsMock.mockImplementation(async (_userA, _userB, options) => {
      options?.onStubs?.(result.items.map(makeStub), result.counts);
      return backgroundCompletion.promise;
    });

    seedSession('alice', 'bob');
    currentRender = await renderApp();
    await submitPrefilledLanding(currentRender.container);

    await waitFor(() => {
      expect(currentRender?.container.textContent).toContain('Shared Film');
    });
    expect(trackEventMock).not.toHaveBeenCalledWith(
      'pair_success',
      expect.anything(),
    );

    await act(async () => {
      backgroundCompletion.resolve(result);
      await backgroundCompletion.promise;
    });

    await waitFor(() => {
      expect(trackEventMock).toHaveBeenCalledWith('pair_success', expect.objectContaining({
        route: 'pair-loading',
        overlap_count: 1,
      }));
    });
  });

  it('retries after a pairing failure and recovers', async () => {
    const result = makeResult('alice', 'bob', [makeItem('retry-film', 'Retry Film')]);

    pairWatchlistsMock
      .mockRejectedValueOnce(new PairWatchlistError('First run failed'))
      .mockImplementationOnce(async (_userA, _userB, options) => {
        options?.onStubs?.(result.items.map(makeStub), result.counts);
        return result;
      });

    seedSession('alice', 'bob');
    currentRender = await renderApp();
    await submitPrefilledLanding(currentRender.container);

    await waitFor(() => {
      expect(currentRender?.container.textContent).toContain("We couldn't finish matching.");
    });

    expect(trackEventMock).toHaveBeenCalledWith('pair_failure', expect.objectContaining({
      route: 'pair-loading',
      failure_type: 'unknown',
      duration_ms: expect.any(Number),
    }));

    const retryButton = Array.from(currentRender.container.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('Try again'));
    expect(retryButton).not.toBeUndefined();

    await click(retryButton!);

    await waitFor(() => {
      expect(currentRender?.container.textContent).toContain('Retry Film');
    });
  });

  it('ignores stale run updates after a second pairing starts', async () => {
    const pendingRuns = new Map<string, () => void>();

    pairWatchlistsMock.mockImplementation((userA: string, userB: string, options) => {
      return new Promise((resolve) => {
        pendingRuns.set(`${userA}-${userB}`, () => {
          const result = makeResult(userA, userB, [
            makeItem(`${userA}-${userB}-film`, `${userA} ${userB} Film`),
          ]);
          options?.onStubs?.(result.items.map(makeStub), result.counts);
          resolve(result);
        });
      });
    });

    currentRender = await renderElement(
      <SessionProvider>
        <SessionHarness />
      </SessionProvider>,
    );

    await click(currentRender.container.querySelector('#run-alice')!);
    await click(currentRender.container.querySelector('#run-charlie')!);

    await act(async () => {
      pendingRuns.get('charlie-dana')?.();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(currentRender?.container.textContent).toContain('charlie dana Film');
    });

    await act(async () => {
      pendingRuns.get('alice-bob')?.();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(currentRender?.container.textContent).toContain('charlie dana Film');
      expect(currentRender?.container.textContent).not.toContain('alice bob Film');
    });
  });

  it('updates all JustWatch links from the global country selector', async () => {
    const result = makeResult('alice', 'bob', [
      makeItem('first-film', 'First Film'),
      makeItem('second-film', 'Second Film'),
    ]);

    pairWatchlistsMock.mockImplementation(async (_userA, _userB, options) => {
      options?.onStubs?.(result.items.map(makeStub), result.counts);
      return result;
    });

    seedSession('alice', 'bob');
    currentRender = await renderApp();
    await submitPrefilledLanding(currentRender.container);

    await waitFor(() => {
      expect(currentRender?.container.textContent).toContain('First Film');
    });

    const countrySelect = currentRender.container.querySelector<HTMLSelectElement>(
      'select[aria-label="JustWatch country"]',
    );
    expect(countrySelect).not.toBeNull();

    await act(async () => {
      countrySelect!.value = 'tr';
      Simulate.change(countrySelect!);
    });

    expect(trackEventMock).toHaveBeenCalledWith('results_filter_changed', {
      route: 'pair-results',
      filter_name: 'country',
      filter_value: 'tr',
    });

    const justWatchLinks = Array.from(
      currentRender.container.querySelectorAll<HTMLAnchorElement>('a'),
    ).filter((anchor) => anchor.textContent?.includes('Search JustWatch'));

    expect(justWatchLinks).toHaveLength(2);
    justWatchLinks.forEach((anchor) => {
      expect(anchor.href).toContain('https://www.justwatch.com/tr/arama?q=');
    });

    await click(justWatchLinks[0]);

    expect(trackEventMock).toHaveBeenCalledWith('justwatch_click', {
      route: 'pair-results',
      country: 'tr',
      item_source: 'both',
      has_year: true,
      position: 1,
    });
  });

  it('filters source dropdown choices to exact result groups', async () => {
    const result = makeResult('alice', 'bob', [
      makeItem('shared-film', 'Shared Film', 'both'),
      makeItem('alice-film', 'Alice Film', 'userA'),
      makeItem('bob-film', 'Bob Film', 'userB'),
    ]);

    pairWatchlistsMock.mockImplementation(async (_userA, _userB, options) => {
      options?.onStubs?.(result.items.map(makeStub), result.counts);
      return result;
    });

    seedSession('alice', 'bob');
    currentRender = await renderApp();
    const sourceRender = currentRender;
    await submitPrefilledLanding(sourceRender.container);

    await waitFor(() => {
      expect(currentRender?.container.textContent).toContain('Shared Film');
      expect(currentRender?.container.textContent).not.toContain('Alice Film');
      expect(currentRender?.container.textContent).not.toContain('Bob Film');
    });

    const getSourceSelect = () => sourceRender.container.querySelector<HTMLSelectElement>(
      'select[aria-label="Filter by source"]',
    );
    expect(getSourceSelect()).not.toBeNull();
    expect(Array.from(getSourceSelect()!.options).map((option) => option.text)).toEqual([
      'All films (3)',
      'Both (1)',
      '@alice only (1)',
      '@bob only (1)',
    ]);
    expect(getSourceSelect()!.value).toBe('both');

    await act(async () => {
      const sourceSelect = getSourceSelect();
      expect(sourceSelect).not.toBeNull();
      sourceSelect!.value = 'userA';
      Simulate.change(sourceSelect!);
    });

    await waitFor(() => {
      expect(currentRender?.container.textContent).not.toContain('Shared Film');
      expect(currentRender?.container.textContent).toContain('Alice Film');
      expect(currentRender?.container.textContent).not.toContain('Bob Film');
    });

    await act(async () => {
      const sourceSelect = getSourceSelect();
      expect(sourceSelect).not.toBeNull();
      sourceSelect!.value = 'both';
      Simulate.change(sourceSelect!);
    });

    await waitFor(() => {
      expect(currentRender?.container.textContent).toContain('Shared Film');
      expect(currentRender?.container.textContent).not.toContain('Alice Film');
      expect(currentRender?.container.textContent).not.toContain('Bob Film');
    });
  });

  it('paginates large result sets with stable load-more appends', async () => {
    const result = makeResult('alice', 'bob', Array.from({ length: 45 }, (_, index) => {
      const item = makeItem(`alice-film-${index + 1}`, `Alice Film ${index + 1}`, 'userA');
      return { ...item, order: index, sourceOrder: index };
    }));

    pairWatchlistsMock.mockImplementation(async (_userA, _userB, options) => {
      options?.onStubs?.(result.items.map(makeStub), result.counts);
      return result;
    });

    seedSession('alice', 'bob');
    currentRender = await renderApp();
    await submitPrefilledLanding(currentRender.container);

    await waitFor(() => {
      expect(currentRender?.container.textContent).toContain('40 of 45 shown');
      expect(currentRender?.container.textContent).toContain('Alice Film 1');
      expect(currentRender?.container.textContent).toContain('Alice Film 40');
      expect(currentRender?.container.textContent).not.toContain('Alice Film 41');
    });

    const loadMoreButton = Array.from(currentRender.container.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('Load 5 more'));
    expect(loadMoreButton).not.toBeUndefined();

    await click(loadMoreButton!);

    await waitFor(() => {
      expect(currentRender?.container.textContent).toContain('45 of 45 shown');
      expect(currentRender?.container.textContent).toContain('Alice Film 41');
      expect(currentRender?.container.textContent).toContain('Alice Film 45');
    });
  });
});
