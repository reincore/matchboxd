import { motion } from 'framer-motion';
import { useSession } from '../../app/SessionContext';
import { Footer } from '../../components/Footer';
import { Header } from '../../components/Header';
import { StepShell } from '../../components/StepShell';
import { Button } from '../../components/Button';
import { SurfaceCard } from '../../components/ui/SurfaceCard';
import { StatusPanel } from '../../components/ui/StatusPanel';
import { trackEvent } from '../../services/analytics';
import type { PairWatchlistProgress } from '../../services/pairWatchlists';
import { usePairingRun } from './hooks/usePairingRun';

export function PairLoadingPage() {
  const { userA, userB, setStep } = useSession();
  const { progress, error, retry } = usePairingRun();

  const pct = computeProgress(progress);
  const returnToLanding = () => {
    trackEvent('restart_clicked', { route: 'pair-loading' });
    setStep('landing');
  };

  return (
    <StepShell>
      <Header onRestart={returnToLanding} />
      <main id="main" className="flex flex-1 items-center px-4 sm:px-6">
        <div className="max-w-lg xl:max-w-xl mx-auto w-full py-8">
          <div className="mb-8">
            <div className="text-xs xl:text-[13px] uppercase tracking-wider text-ink-400 mb-2">
              pairing
            </div>
            <h1 className="font-display text-3xl sm:text-4xl xl:text-5xl leading-tight">
              @{userA} <span className="text-ink-500">×</span> @{userB}
            </h1>
          </div>

          {error ? (
            <ErrorView
              message={error}
              onRetry={retry}
              onBack={returnToLanding}
            />
          ) : (
            <>
              <MatchboxdLoader />
              <SurfaceCard>
                <div className="mb-4 flex items-center gap-3">
                  <Spinner />
                  <div className="flex-1">
                    <div className="text-sm text-ink-100 xl:text-base">{progress.message}</div>
                    <div className="mt-0.5 text-[11px] uppercase tracking-wider text-ink-500 xl:text-[12px]">
                      {stageLabel(progress.stage)}
                    </div>
                  </div>
                </div>

                <div className="h-1.5 overflow-hidden rounded-full bg-ink-800">
                  <motion.div
                    className="h-full bg-accent"
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
                  />
                </div>

                <div className="mt-3 text-[11px] leading-relaxed text-ink-500 xl:text-[12px]">
                  Reading public Letterboxd watchlists, then preparing the first
                  mutual matches so results can appear sooner.
                </div>
              </SurfaceCard>
            </>
          )}
        </div>
      </main>
      <Footer />
    </StepShell>
  );
}

function stageLabel(stage: PairWatchlistProgress['stage']): string {
  switch (stage) {
    case 'watchlists':
      return 'reading public watchlists';
    case 'intersection':
      return 'preparing matches';
    case 'first-results':
      return 'ranking mutual matches';
    case 'details':
      return 'preparing matches';
    case 'done':
      return 'done';
  }
}

function computeProgress(p: PairWatchlistProgress): number {
  switch (p.stage) {
    case 'watchlists': {
      if (!p.pageTotal || !p.pageLoaded) return 0;
      return Math.round(70 * (p.pageLoaded / p.pageTotal));
    }
    case 'intersection':
      return 72;
    case 'first-results': {
      if (!p.detailsTotal) return 75;
      const prepared = p.detailsLoaded ?? 0;
      return Math.round(70 + 25 * (prepared / p.detailsTotal));
    }
    case 'details':
      return 95;
    case 'done':
      return 100;
  }
}

function MatchboxdLoader() {
  return (
    <div className="flex justify-center mb-5" aria-hidden>
      <div className="flex items-center justify-center w-24 h-14 rounded-xl border border-accent/30 shadow-matchbox-glow">
        <div className="relative flex items-center justify-center w-full h-full overflow-hidden rounded-xl">
          {/* Equal participants in motion; only the overlap should feel brighter. */}
          <div className="absolute w-8 h-8 rounded-full bg-accent mix-blend-screen animate-match-left" />
          <div className="absolute w-8 h-8 rounded-full bg-accent mix-blend-screen animate-match-right" />
        </div>
      </div>
    </div>
  );
}

function Spinner() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className="animate-spin shrink-0"
    >
      <circle cx="12" cy="12" r="9" stroke="#262b3c" strokeWidth="2.5" />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="#ec4899"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ErrorView({
  message,
  onRetry,
  onBack,
}: {
  message: string;
  onRetry: () => void;
  onBack: () => void;
}) {
  return (
    <StatusPanel
      title="We couldn&apos;t finish matching."
      description={message}
      actions={
        <>
          <Button variant="secondary" size="md" onClick={onBack}>
            Change usernames
          </Button>
          <Button size="md" onClick={onRetry}>
            Try again
          </Button>
        </>
      }
    />
  );
}
