import { useEffect, useState } from 'react';
import { useSession } from '../../../app/SessionContext';
import {
  PairWatchlistError,
  pairWatchlists,
  type PairWatchlistProgress,
} from '../../../services/pairWatchlists';
import { trackEvent } from '../../../services/analytics';
import { measureDuration, nowMs } from '../../../services/performanceMetrics';

const INITIAL_PROGRESS: PairWatchlistProgress = {
  stage: 'watchlists',
  message: 'Getting started…',
};

function causeCode(reason: unknown): string | null {
  const cause = reason instanceof PairWatchlistError ? reason.cause : null;
  if (!cause || typeof cause !== 'object' || !('code' in cause)) return null;
  const code = (cause as { code?: unknown }).code;
  return typeof code === 'string' ? code : null;
}

function classifyPairFailure(reason: unknown): string {
  const code = causeCode(reason);
  if (code === 'not-found') return 'missing_profile';
  if (code === 'private') return 'private_watchlist';

  const message = reason instanceof Error
    ? reason.message.toLowerCase()
    : String(reason ?? '').toLowerCase();

  if (message.includes('identical') || message.includes('different letterboxd usernames')) {
    return 'same_user';
  }
  if (message.includes('username')) return 'invalid_username';
  if (message.includes('private')) return 'private_watchlist';
  if (message.includes("couldn't find") || message.includes('couldn’t find')) {
    return 'missing_profile';
  }
  if (message.includes('rate-limit') || message.includes('rate limited') || message.includes('proxy')) {
    return 'proxy_error';
  }
  if (message.includes('blocked')) return 'letterboxd_blocked';
  if (message.includes('parse')) return 'parse_error';
  if (message.includes('empty watchlist') || message.includes('watchlist is empty')) {
    return 'empty_watchlist';
  }
  return 'unknown';
}

export function usePairingRun() {
  const {
    userA,
    userB,
    setStep,
    startPairingRun,
    applyPairingStubs,
    applyPairingItem,
    completePairingRun,
  } = useSession();
  const [progress, setProgress] = useState<PairWatchlistProgress>(INITIAL_PROGRESS);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const runId = startPairingRun();
    const startedAt = nowMs();
    let isMounted = true;

    setError(null);
    setProgress(INITIAL_PROGRESS);

    void pairWatchlists(userA, userB, {
      onProgress: (nextProgress) => {
        if (isMounted) {
          setProgress(nextProgress);
        }
      },
      onStubs: (stubs, counts) => {
        const applied = applyPairingStubs(runId, stubs, counts);
        if (applied) {
          setStep('pair-results');
        }
      },
      onItem: (item) => {
        applyPairingItem(runId, item);
      },
    })
      .then((result) => {
        trackEvent('pair_success', {
          route: 'pair-loading',
          overlap_count: result.counts.overlap,
          watchlist_a_count: result.counts.watchlistA,
          watchlist_b_count: result.counts.watchlistB,
          candidate_count: result.items.length,
          user_a_only_count: result.counts.userAOnly,
          user_b_only_count: result.counts.userBOnly,
          first_results_ready_ms: result.performance?.firstResultsReadyMs,
          detail_fetches_before_first_render: result.performance?.detailFetchesBeforeFirstRender,
          background_shared_fetches: result.performance?.backgroundSharedFetches,
          duration_ms: measureDuration(startedAt),
        });
        completePairingRun(runId, result);
      })
      .catch((reason) => {
        if (!isMounted) return;
        trackEvent('pair_failure', {
          route: 'pair-loading',
          failure_type: classifyPairFailure(reason),
          duration_ms: measureDuration(startedAt),
        });
        setError(
          reason instanceof PairWatchlistError
            ? reason.message
            : 'Something went wrong while reading your watchlists.',
        );
      });

    return () => {
      isMounted = false;
    };
  }, [
    attempt,
    applyPairingItem,
    applyPairingStubs,
    completePairingRun,
    setStep,
    startPairingRun,
    userA,
    userB,
  ]);

  return {
    progress,
    error,
    retry: () => {
      setError(null);
      setProgress({ stage: 'watchlists', message: 'Retrying…' });
      setAttempt((current) => current + 1);
    },
  };
}
