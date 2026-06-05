import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';

const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const JSON_PATH = resolve(ROOT, 'docs/performance/selection-benchmark.json');
const MD_PATH = resolve(ROOT, 'docs/performance/selection-benchmark.md');
const PAGE_SIZE = 40;
const FIRST_RESULTS_SHARED_LIMIT = 40;

function buildFixture() {
  const shared = Array.from({ length: 57 }, (_, index) => `shared-${index + 1}`);
  const userAOnly = Array.from({ length: 595 }, (_, index) => `deniz-only-${index + 1}`);
  const userBOnly = Array.from({ length: 643 }, (_, index) => `perzona-only-${index + 1}`);

  return {
    name: 'denizsaglam-perzona-sized-fixture',
    userAWatchlist: [...shared, ...userAOnly],
    userBWatchlist: [...shared, ...userBOnly],
    shared,
    userAOnly,
    userBOnly,
  };
}

function countBySource(candidates) {
  return candidates.reduce(
    (counts, item) => {
      counts[item.source] += 1;
      return counts;
    },
    { both: 0, userA: 0, userB: 0 },
  );
}

function interleave(userA, userB, startOrder) {
  const candidates = [];
  let order = startOrder;

  for (let index = 0; index < Math.max(userA.length, userB.length); index += 1) {
    if (index < userA.length) {
      candidates.push({ ...userA[index], order });
      order += 1;
    }
    if (index < userB.length) {
      candidates.push({ ...userB[index], order });
      order += 1;
    }
  }

  return candidates;
}

function legacyCappedSelection(fixture) {
  const setB = new Set(fixture.userBWatchlist);
  const setA = new Set(fixture.userAWatchlist);
  const overlap = fixture.userAWatchlist.filter((slug) => setB.has(slug));
  const onlyA = fixture.userAWatchlist.filter((slug) => !setB.has(slug));
  const onlyB = fixture.userBWatchlist.filter((slug) => !setA.has(slug));

  const shared = overlap.slice(0, 60).map((slug, index) => ({
    slug,
    source: 'both',
    order: index,
  }));
  const userA = onlyA.slice(0, 20).map((slug, index) => ({
    slug,
    source: 'userA',
    sourceOrder: index,
  }));
  const userB = onlyB.slice(0, 20).map((slug, index) => ({
    slug,
    source: 'userB',
    sourceOrder: index,
  }));

  return [...shared, ...interleave(userA, userB, shared.length)];
}

function fullPoolSelection(fixture) {
  const setB = new Set(fixture.userBWatchlist);
  const setA = new Set(fixture.userAWatchlist);
  const overlap = fixture.userAWatchlist.filter((slug) => setB.has(slug));
  const onlyA = fixture.userAWatchlist.filter((slug) => !setB.has(slug));
  const onlyB = fixture.userBWatchlist.filter((slug) => !setA.has(slug));

  const shared = overlap.map((slug, index) => ({
    slug,
    source: 'both',
    sourceOrder: index,
    rating: 5 - ((index % 40) / 10),
    ratingCount: 10_000 - index,
  }));
  const firstShared = shared.slice(0, FIRST_RESULTS_SHARED_LIMIT);
  const remainingShared = shared.slice(FIRST_RESULTS_SHARED_LIMIT);
  const rankedFirstShared = [...firstShared]
    .sort((a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount || a.sourceOrder - b.sourceOrder)
    .map((item, index) => ({ ...item, order: index }));
  const remainingSharedStubs = remainingShared.map((item, index) => ({
    slug: item.slug,
    source: item.source,
    sourceOrder: item.sourceOrder,
    order: rankedFirstShared.length + index,
  }));
  const userA = onlyA.map((slug, index) => ({
    slug,
    source: 'userA',
    sourceOrder: index,
  }));
  const userB = onlyB.map((slug, index) => ({
    slug,
    source: 'userB',
    sourceOrder: index,
  }));

  return [
    ...rankedFirstShared,
    ...remainingSharedStubs,
    ...interleave(userA, userB, rankedFirstShared.length + remainingSharedStubs.length),
  ];
}

function measureScenario(name, fixture, selectCandidates) {
  const heapBeforeBytes = process.memoryUsage().heapUsed;
  const startedAt = performance.now();
  const candidates = selectCandidates(fixture);
  const selectionMs = performance.now() - startedAt;
  const firstVisibleStartedAt = performance.now();
  const firstVisible = candidates.slice(0, PAGE_SIZE);
  const firstVisibleMs = performance.now() - firstVisibleStartedAt;
  const loadMoreStartedAt = performance.now();
  const afterOneLoadMore = candidates.slice(0, Math.min(PAGE_SIZE * 2, candidates.length));
  const loadMoreAppendMs = performance.now() - loadMoreStartedAt;
  const sourceCounts = countBySource(candidates);
  const oneSidedInSecondPage = afterOneLoadMore
    .slice(PAGE_SIZE)
    .filter((item) => item.source !== 'both')
    .length;
  const heapAfterBytes = process.memoryUsage().heapUsed;
  const firstRenderDetailFetches = name === 'after_full_paged'
    ? Math.min(fixture.shared.length, FIRST_RESULTS_SHARED_LIMIT)
    : 0;
  const backgroundSharedFetches = name === 'after_full_paged'
    ? Math.max(fixture.shared.length - FIRST_RESULTS_SHARED_LIMIT, 0)
    : 0;

  return {
    name,
    candidateCount: candidates.length,
    sourceCounts,
    selectionMs: Number(selectionMs.toFixed(3)),
    firstVisibleResultMs: Number((selectionMs + firstVisibleMs).toFixed(3)),
    detailFetchesBeforeFirstRender: firstRenderDetailFetches,
    backgroundSharedFetches,
    totalDetailFetchesTriggeredByPairing: name === 'after_full_paged'
      ? fixture.shared.length
      : candidates.length,
    loadMoreAppendMs: Number(loadMoreAppendMs.toFixed(3)),
    detailFetchesTriggeredByFirstLoadMore: name === 'after_full_paged'
      ? oneSidedInSecondPage
      : 0,
    initialDomItemCount: firstVisible.length,
    afterOneLoadMoreDomItemCount: afterOneLoadMore.length,
    storedItemCount: candidates.length,
    heapUsedBytes: heapAfterBytes,
    heapDeltaBytes: heapAfterBytes - heapBeforeBytes,
  };
}

function renderMarkdown(report) {
  const rows = report.scenarios.map((scenario) => (
    `| ${scenario.name} | ${scenario.candidateCount} | ${scenario.sourceCounts.both} | ${scenario.sourceCounts.userA} | ${scenario.sourceCounts.userB} | ${scenario.detailFetchesBeforeFirstRender} | ${scenario.backgroundSharedFetches} | ${scenario.totalDetailFetchesTriggeredByPairing} | ${scenario.initialDomItemCount} | ${scenario.afterOneLoadMoreDomItemCount} | ${scenario.heapDeltaBytes} | ${scenario.selectionMs} | ${scenario.firstVisibleResultMs} | ${scenario.loadMoreAppendMs} |`
  )).join('\n');

  return `# Matchboxd Selection Performance Benchmark

Generated from a deterministic fixture matching the reported @denizsaglam / @perzona watchlist sizes.

Fixture:
- User A watchlist entries: ${report.fixture.userAWatchlistCount}
- User B watchlist entries: ${report.fixture.userBWatchlistCount}
- Shared films: ${report.fixture.sharedCount}
- User A only: ${report.fixture.userAOnlyCount}
- User B only: ${report.fixture.userBOnlyCount}
- Page size: ${PAGE_SIZE}
- First shared batch before render: ${FIRST_RESULTS_SHARED_LIMIT}

| Scenario | Candidates | Both | User A only | User B only | Detail fetches before first render | Background shared fetches | Total detail fetches triggered by pairing | Initial DOM items | DOM items after one load more | Heap delta bytes | Selection ms | First visible result ms | Load-more append ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
${rows}

Notes:
- \`before_capped_near_misses\` models the committed capped behavior: max 60 shared and 40 near-misses split 20/20.
- \`after_full_paged\` models full result pools with a fast ranked first shared batch, background shared enrichment, and stable 40-item pagination.
- Local timings are deterministic harness timings, not live Letterboxd network timings.
- The important product comparison is candidate coverage and detail-fetch pressure before first render.
`;
}

function main() {
  const fixture = buildFixture();
  const report = {
    generatedAt: new Date().toISOString(),
    pageSize: PAGE_SIZE,
    fixture: {
      name: fixture.name,
      userAWatchlistCount: fixture.userAWatchlist.length,
      userBWatchlistCount: fixture.userBWatchlist.length,
      sharedCount: fixture.shared.length,
      userAOnlyCount: fixture.userAOnly.length,
      userBOnlyCount: fixture.userBOnly.length,
    },
    scenarios: [
      measureScenario('before_capped_near_misses', fixture, legacyCappedSelection),
      measureScenario('after_full_paged', fixture, fullPoolSelection),
    ],
  };

  if (process.argv.includes('--write')) {
    mkdirSync(dirname(JSON_PATH), { recursive: true });
    writeFileSync(JSON_PATH, `${JSON.stringify(report, null, 2)}\n`);
    writeFileSync(MD_PATH, renderMarkdown(report));
  } else {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  }
}

main();
