# Matchboxd Implementation Workflow

This workflow connects product evidence to shipped code. It adds implementation agents to the existing advisory loop without letting them make product strategy decisions.

## Flow

```text
evidence -> Product Director memo -> decision_backlog approval
  -> Implementation Planner -> implementation_queue
  -> Developer -> Tester -> Verifier / Release Gate
  -> founder release approval -> verification_log
```

## Roles

| Role | Owns | Does Not Own |
|---|---|---|
| Product Director | Product recommendation and priority. | Code implementation. |
| Implementation Planner | Decision-complete implementation brief. | Changing product direction. |
| Developer | Focused code/docs changes. | Expanding scope beyond the brief. |
| Tester | Regression search and acceptance-criteria checks. | Redefining success criteria after implementation. |
| Verifier / Release Gate | Release-readiness recommendation. | Final founder approval. |

## Implementation Queue

Only create an `implementation_queue` row when a `decision_backlog` item is `approved`. Each row should include:

- linked decision ID
- implementation brief
- acceptance criteria
- test plan
- telemetry/event impact
- status
- owner

Statuses:

- `planned`
- `in_progress`
- `implemented`
- `testing`
- `verification`
- `ready_for_release`
- `released`
- `blocked`
- `rolled_back`

## Verification Log

Create a `verification_log` row after Tester or Verifier review. Each row should include:

- linked implementation ID
- verifier role
- checks run
- result
- issues found
- release recommendation
- post-release metric to watch

Results:

- `pass`
- `pass_with_caveats`
- `fail`
- `blocked`

## Release Gate Rules

- No implementation starts without an approved `decision_backlog` row.
- No release is recommended without acceptance criteria and test results.
- No analytics event ships outside `event-contract.md` unless the contract is updated first.
- No implementation agent may promote a `needs_evidence` idea into build work.
- Founder approval remains the final release gate.

## Default Checks

For most Matchboxd implementation work:

- `npm run lint`
- relevant Vitest tests
- `npm test` for shared logic, analytics, routing, or scraping changes
- manual/local browser check for UI changes
- event payload review for analytics changes

## First Implementation Candidates

From the first live orchestration run:

1. DB-001: audit/fix mutual-overlap-first result ordering.
2. DB-002: run international JustWatch link QA and fix routing or fallback copy.
3. DB-004: implement lightweight product analytics from `event-contract.md`.

DB-003, group/collaborative watchlist, stays in `needs_evidence` until analytics and fake-door intent exist.
