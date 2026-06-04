import type {
  PairWatchlistCandidate,
  PairWatchlistCounts,
} from './types';

export interface PairCandidateSelection {
  candidates: PairWatchlistCandidate[];
  overlapCandidates: PairWatchlistCandidate[];
  userACandidates: PairWatchlistCandidate[];
  userBCandidates: PairWatchlistCandidate[];
  counts: PairWatchlistCounts;
}

function candidate(
  slug: string,
  source: PairWatchlistCandidate['source'],
  sourceOrder: number,
): PairWatchlistCandidate {
  return { slug, source, sourceOrder };
}

function interleaveOneSided(
  userACandidates: PairWatchlistCandidate[],
  userBCandidates: PairWatchlistCandidate[],
  startOrder: number,
): PairWatchlistCandidate[] {
  const candidates: PairWatchlistCandidate[] = [];
  let order = startOrder;

  for (let index = 0; index < Math.max(userACandidates.length, userBCandidates.length); index += 1) {
    if (index < userACandidates.length) {
      candidates.push({ ...userACandidates[index], order });
      order += 1;
    }
    if (index < userBCandidates.length) {
      candidates.push({ ...userBCandidates[index], order });
      order += 1;
    }
  }

  return candidates;
}

function countsFor(
  listA: string[],
  listB: string[],
  overlapCount: number,
  userAOnlyCount: number,
  userBOnlyCount: number,
  filtered: number,
): PairWatchlistCounts {
  return {
    watchlistA: listA.length,
    watchlistB: listB.length,
    overlap: overlapCount,
    userAOnly: userAOnlyCount,
    userBOnly: userBOnlyCount,
    filtered,
    enriched: 0,
  };
}

export function selectPairCandidates(
  listA: string[],
  listB: string[],
): PairCandidateSelection {
  const setA = new Set(listA);
  const setB = new Set(listB);
  const overlap = listA.filter((slug) => setB.has(slug));
  const onlyA = listA.filter((slug) => !setB.has(slug));
  const onlyB = listB.filter((slug) => !setA.has(slug));

  const overlapCandidates = overlap.map((slug, index) => ({
    ...candidate(slug, 'both', index),
    order: index,
  }));
  const userACandidates = onlyA.map((slug, index) => candidate(slug, 'userA', index));
  const userBCandidates = onlyB.map((slug, index) => candidate(slug, 'userB', index));
  const oneSidedCandidates = interleaveOneSided(
    userACandidates,
    userBCandidates,
    overlapCandidates.length,
  );
  const candidates = [...overlapCandidates, ...oneSidedCandidates];

  return {
    candidates,
    overlapCandidates,
    userACandidates,
    userBCandidates,
    counts: countsFor(
      listA,
      listB,
      overlap.length,
      onlyA.length,
      onlyB.length,
      candidates.length,
    ),
  };
}

export function selectLegacyCappedPairCandidates(
  listA: string[],
  listB: string[],
  maxOverlap = 60,
  maxNearMisses = 40,
): PairCandidateSelection {
  const setA = new Set(listA);
  const setB = new Set(listB);
  const overlap = listA.filter((slug) => setB.has(slug));
  const onlyA = listA.filter((slug) => !setB.has(slug));
  const onlyB = listB.filter((slug) => !setA.has(slug));

  const overlapToUse = overlap.slice(0, maxOverlap);
  const halfCap = Math.ceil(maxNearMisses / 2);
  const cappedA = onlyA.slice(0, halfCap);
  const cappedB = onlyB.slice(0, halfCap);

  const overlapCandidates = overlapToUse.map((slug, index) => ({
    ...candidate(slug, 'both', index),
    order: index,
  }));
  const userACandidates = cappedA.map((slug, index) => candidate(slug, 'userA', index));
  const userBCandidates = cappedB.map((slug, index) => candidate(slug, 'userB', index));
  const oneSidedCandidates = interleaveOneSided(
    userACandidates,
    userBCandidates,
    overlapCandidates.length,
  ).slice(0, maxNearMisses);
  const candidates = [...overlapCandidates, ...oneSidedCandidates];

  return {
    candidates,
    overlapCandidates,
    userACandidates,
    userBCandidates,
    counts: countsFor(
      listA,
      listB,
      overlap.length,
      onlyA.length,
      onlyB.length,
      candidates.length,
    ),
  };
}

export function interleaveCandidatesForDisplay(
  userACandidates: PairWatchlistCandidate[],
  userBCandidates: PairWatchlistCandidate[],
  startOrder: number,
): PairWatchlistCandidate[] {
  return interleaveOneSided(userACandidates, userBCandidates, startOrder);
}
