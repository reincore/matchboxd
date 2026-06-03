# Weekly Product Director Memo

## Week

- Week ending: 2026-06-03
- Evidence hub: Matchboxd Evidence Hub, first live run
- Data sources included: friend/MUBI feedback, Cloudflare dashboard highlights, Cloudflare metric CSVs, Worker logs CSV, current competitor scan
- Data sources missing: first-party product events, pair-start rate, pair-success rate, JustWatch click data, repeat-user cohorts, direct interview transcripts

## Executive Read

- One-sentence recommendation: continue validation, but prioritize trust and measurement before building group matching.
- Confidence: medium for immediate fixes, low-medium for group/collaborative-watchlist demand.
- Primary decision this week: Matchboxd has enough qualitative pull to keep testing, but still lacks product analytics needed to choose the next larger feature.

## Evidence Summary

| Area | Strongest Evidence | Source Rows / Links | Confidence |
|---|---|---|---|
| Repeat use | Collaborative watchlist and group matching suggest repeat-use intent, but no direct returning-user evidence exists. | FB-001, FB-006 | Low-medium |
| User needs | Mutual matches must be first; international JustWatch links must work; group mode is the loudest expansion request. | FB-001, FB-004, FB-005, FB-006 | Medium |
| Funnel / behavior | Cloudflare shows 621 unique visitors and 5.33k requests over 7 days, but no product-event funnel exists. | analytics_weekly rows 5-7 | Medium for traffic, low for behavior |
| Reliability | Worker logs show 471 invocations, 437 HTTP 200, 34 HTTP 400, all outcomes ok; CPU and wall time look healthy. | analytics_weekly row 7 | Medium |
| Market / competitors | Group movie matching and shared watchlists are active competitor surfaces; Matchboxd's edge is imported Letterboxd taste. | CW-001 to CW-005 | Medium |

## Top User Needs

1. Need: make the mutual overlap obviously primary.
   Evidence: MUBI cumulative feedback says default ordering surfaced a one-sided watchlist entry first.
   Inference: even if the result technically contains overlap, perceived ordering can break trust in the product promise.

2. Need: make watch-action links reliable internationally.
   Evidence: friends abroad got JustWatch page-not-found style errors, while a Denmark VPN spot check worked.
   Inference: the issue may be country/film-specific or generated-route-specific; it needs a small QA matrix before a code fix.

3. Need: test whether Matchboxd should become group/collaborative.
   Evidence: multiple friends asked for group matching, and MUBI feedback asked for a collaborative watchlist like Spotify.
   Inference: this is likely the strongest next wedge, but should be fake-door tested before building accounts or persistence.

## Competitor / Market Changes

- Letterboxd already has streaming-service filtering and notifications for paid users, but not the explicit pair/group consensus workflow.
- MatchaFilm, DuoFlix, and MatchWatch validate that group/couple movie matching is a crowded category.
- JustWatch remains the availability/trust layer, so Matchboxd should not overpromise exact availability until links are tested internationally.

## Experiment Results

| Experiment | Status | Result | Decision |
|---|---|---|---|
| EXP-001 save/share fake door | Planned | Not run yet | Keep |
| EXP-002 JustWatch international QA | Planned | Not run yet | Run first |
| EXP-003 group/collab fake doors | Planned | Not run yet | Run after analytics |
| EXP-004 overlap-first ordering audit | Planned | Not run yet | Run first |

## Recommended Actions

| Priority | Action | Why Now | Evidence | Owner |
|---|---|---|---|---|
| P1 | Audit and fix overlap-first result ordering. | Core promise and first-result trust are at stake. | FB-004, DB-001 | Founder |
| P1 | Run JustWatch international link QA. | Abroad link failures hurt the final action moment. | FB-005, DB-002 | Founder |
| P1 | Implement lightweight product analytics. | Cloudflare cannot answer pair-start, success, repeat-use, or fake-door intent. | analytics_weekly rows 5-7, DB-004 | Founder |

## What We Cannot Conclude Yet

- Whether visitors are successfully completing pair matches.
- Whether the 621 visitors include many real users, bots, repeated friend tests, or low-intent traffic.
- Whether group matching will drive repeat use or is just an attractive idea.
- Whether collaborative watchlists are worth accounts/persistence.
- Whether the JustWatch abroad issue is broad, country-specific, or title-specific.
- Whether actor/director exploration belongs in the core movie-night flow.

## Backlog Rows Added Or Updated

- DB-001: overlap-first ordering audit/fix.
- DB-002: international JustWatch QA.
- DB-003: group/collab fake doors, gated on analytics.
- DB-004: product analytics implementation.
- DB-005: actor/director idea as interview question only.

## Founder Approval

- Approved: none yet.
- Rejected: none.
- Needs more evidence: group matching, collaborative watchlist, actor/director exploration.
