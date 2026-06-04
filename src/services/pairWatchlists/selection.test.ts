import { describe, expect, it } from 'vitest';
import {
  selectLegacyCappedPairCandidates,
  selectPairCandidates,
} from './selection';

describe('selectPairCandidates', () => {
  it('keeps the full candidate pool and interleaves one-sided display order', () => {
    const result = selectPairCandidates(
      ['shared-a', 'only-a-1', 'only-a-2', 'shared-b'],
      ['only-b-1', 'shared-a', 'only-b-2', 'shared-b'],
    );

    expect(result.candidates).toEqual([
      { slug: 'shared-a', source: 'both', sourceOrder: 0, order: 0 },
      { slug: 'shared-b', source: 'both', sourceOrder: 1, order: 1 },
      { slug: 'only-a-1', source: 'userA', sourceOrder: 0, order: 2 },
      { slug: 'only-b-1', source: 'userB', sourceOrder: 0, order: 3 },
      { slug: 'only-a-2', source: 'userA', sourceOrder: 1, order: 4 },
      { slug: 'only-b-2', source: 'userB', sourceOrder: 1, order: 5 },
    ]);
    expect(result.counts).toEqual({
      watchlistA: 4,
      watchlistB: 4,
      overlap: 2,
      userAOnly: 2,
      userBOnly: 2,
      filtered: 6,
      enriched: 0,
    });
  });

  it('does not cap large one-sided result pools', () => {
    const shared = Array.from({ length: 57 }, (_, index) => `shared-${index}`);
    const onlyA = Array.from({ length: 595 }, (_, index) => `a-${index}`);
    const onlyB = Array.from({ length: 643 }, (_, index) => `b-${index}`);

    const result = selectPairCandidates(
      [...shared, ...onlyA],
      [...shared, ...onlyB],
    );

    expect(result.counts).toMatchObject({
      watchlistA: 652,
      watchlistB: 700,
      overlap: 57,
      userAOnly: 595,
      userBOnly: 643,
      filtered: 1295,
    });
    expect(result.candidates.filter((item) => item.source === 'userA')).toHaveLength(595);
    expect(result.candidates.filter((item) => item.source === 'userB')).toHaveLength(643);
  });
});

describe('selectLegacyCappedPairCandidates', () => {
  it('models the previous capped near-miss behavior for benchmarks', () => {
    const shared = Array.from({ length: 57 }, (_, index) => `shared-${index}`);
    const onlyA = Array.from({ length: 595 }, (_, index) => `a-${index}`);
    const onlyB = Array.from({ length: 643 }, (_, index) => `b-${index}`);

    const result = selectLegacyCappedPairCandidates(
      [...shared, ...onlyA],
      [...shared, ...onlyB],
      60,
      40,
    );

    expect(result.candidates).toHaveLength(97);
    expect(result.candidates.filter((item) => item.source === 'both')).toHaveLength(57);
    expect(result.candidates.filter((item) => item.source === 'userA')).toHaveLength(20);
    expect(result.candidates.filter((item) => item.source === 'userB')).toHaveLength(20);
  });
});
