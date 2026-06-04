# Matchboxd Selection Performance Benchmark

Generated from a deterministic fixture matching the reported @denizsaglam / @perzona watchlist sizes.

Fixture:
- User A watchlist entries: 652
- User B watchlist entries: 700
- Shared films: 57
- User A only: 595
- User B only: 643
- Page size: 40

| Scenario | Candidates | Both | User A only | User B only | Detail fetches before first render | Total detail fetches triggered by pairing | Initial DOM items | DOM items after one load more | Heap delta bytes | Selection ms | First visible result ms | Load-more append ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| before_capped_near_misses | 97 | 57 | 20 | 20 | 0 | 97 | 40 | 80 | 145800 | 0.323 | 0.324 | 0.001 |
| after_full_paged | 1295 | 57 | 595 | 643 | 57 | 57 | 40 | 80 | 220472 | 1.293 | 1.296 | 0.002 |

Notes:
- `before_capped_near_misses` models the committed capped behavior: max 60 shared and 40 near-misses split 20/20.
- `after_full_paged` models full result pools with shared ranking and stable 40-item pagination.
- Local timings are deterministic harness timings, not live Letterboxd network timings.
- The important product comparison is candidate coverage and detail-fetch pressure before first render.
