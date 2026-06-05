import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

interface BenchmarkScenario {
  name: string;
  candidateCount: number;
  sourceCounts: {
    both: number;
    userA: number;
    userB: number;
  };
  detailFetchesBeforeFirstRender: number;
  backgroundSharedFetches: number;
  totalDetailFetchesTriggeredByPairing: number;
}

interface BenchmarkReport {
  scenarios: BenchmarkScenario[];
}

describe('selection performance report', () => {
  it('captures the expected before and after candidate coverage', () => {
    const reportPath = resolve(
      process.cwd(),
      'docs/performance/selection-benchmark.json',
    );
    const report = JSON.parse(readFileSync(reportPath, 'utf8')) as BenchmarkReport;
    const before = report.scenarios.find((scenario) => scenario.name === 'before_capped_near_misses');
    const after = report.scenarios.find((scenario) => scenario.name === 'after_full_paged');

    expect(before).toMatchObject({
      candidateCount: 97,
      sourceCounts: { both: 57, userA: 20, userB: 20 },
      detailFetchesBeforeFirstRender: 0,
      backgroundSharedFetches: 0,
      totalDetailFetchesTriggeredByPairing: 97,
    });
    expect(after).toMatchObject({
      candidateCount: 1295,
      sourceCounts: { both: 57, userA: 595, userB: 643 },
      detailFetchesBeforeFirstRender: 40,
      backgroundSharedFetches: 17,
      totalDetailFetchesTriggeredByPairing: 57,
    });
  });
});
