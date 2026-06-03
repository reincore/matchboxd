# Matchboxd Product Orchestration

This playbook turns Matchboxd product learning and implementation into a mostly-free operating loop. It is intentionally manual first: collect evidence in a Sheets-ready hub, run AI-assisted synthesis, approve product decisions, then move approved work through developer, tester, and verifier gates before adding automation platforms such as n8n.

## Operating Model

- Primary decision: are users likely to repeat Matchboxd with the same partner, friend, or group?
- Supporting decisions: which market/category is most promising, and which features deserve implementation?
- Authority: evidence agents are advisory; implementation agents execute only approved decisions; the founder approves product direction and release.
- Cost posture: free or near-free first. Use Google Sheets, manual AI sessions, Cloudflare stats, GitHub insights, and later PostHog Free.
- Automation posture: defer n8n, Make, Apps Script, or scheduled GitHub Actions until the manual weekly loop becomes repetitive and valuable.

## Evidence Hub

Use `matchboxd-evidence-hub.xlsx` as the source template and import it into Google Sheets. The workbook has seven tabs:

| Tab | Purpose |
|---|---|
| `feedback_raw` | Friend feedback, interviews, social replies, and direct observations. |
| `analytics_weekly` | Weekly Cloudflare, GitHub, and later PostHog metrics. |
| `competitor_watch` | Competitor moves, pricing, positioning, launches, and market notes. |
| `experiments` | Validation experiments, hypotheses, status, results, and decisions. |
| `decision_backlog` | Recommended product decisions or backlog items tied to evidence. |
| `implementation_queue` | Approved work translated into implementation briefs, acceptance criteria, tests, and status. |
| `verification_log` | Tester/verifier results, release recommendations, and post-release metrics. |

Every recommendation must trace back to at least one row in the evidence hub, existing strategy docs, or an explicit assumption.

## Weekly Loop

Run this cadence once per week while the product is still in validation mode:

1. Add raw friend feedback and interview notes to `feedback_raw`.
2. Add Cloudflare/GitHub stats to `analytics_weekly`; add PostHog exports once analytics exists.
3. Add 3-5 competitor or adjacent-product observations to `competitor_watch`.
4. Update active tests in `experiments`.
5. Ask the manual agents in `agent-playbook.md` to produce role-specific briefs.
6. Ask the Product Director agent to write one memo using `weekly-memo-template.md`.
7. Convert only the highest-confidence recommendations into `decision_backlog` rows.
8. For approved decisions only, create `implementation_queue` rows and run Implementation Planner, Developer, Tester, and Verifier roles.

## Evidence Rules

- Keep evidence and inference separate.
- Do not claim activation, retention, conversion, repeat behavior, or willingness to pay until there is analytics, interview, or experiment evidence.
- Treat friend feedback as directional, not representative.
- Treat Cloudflare traffic as reach/proxy health until product analytics exists.
- Repeat-use evidence outranks broad feature enthusiasm.
- Market research can propose experiments, but should not directly justify large builds.

## Phase Gates

| Phase | Trigger | Tooling |
|---|---|---|
| Phase 0: Manual loop | Current state, no first-party analytics. | Google Sheets, Cloudflare dashboard, GitHub insights, manual AI synthesis. |
| Phase 1: Instrumented loop | Product analytics has shipped. | Add PostHog funnels/events and surveys to the weekly evidence export. |
| Phase 2: Implementation loop | Decisions are approved and ready to build. | Implementation Planner, Developer, Tester, Verifier, and release-gate records. |
| Phase 3: Light automation | Weekly manual ingestion or implementation handoff is repetitive and still useful. | Google Apps Script, GitHub Actions, Make, or self-hosted n8n. |
| Phase 4: Agentic automation | Evidence volume grows and recommendations remain traceable. | Scheduled market scans, issue drafting, and weekly memo generation with strict founder approval. |

## Decision Thresholds

Use the existing thresholds in `docs/matchboxd-strategy-analysis.md` as defaults:

- Continue cautiously if pair starts, pair success, and share/save/add-friend intent are healthy, and interviews show repeat-use stories.
- Keep as side project if people like it but repeat/share/save intent stays weak.
- Avoid startup-scale investment if users call it neat once but do not show repeat intent.

## Related Docs

- `event-contract.md` defines the product analytics events to implement later.
- `agent-playbook.md` defines the advisory agent roles and prompt pack.
- `implementation-workflow.md` defines the developer, tester, verifier, and release-gate loop.
- `weekly-memo-template.md` defines the required weekly Product Director output.
- `../strategy-research-package.md` supplies the browse-enabled market research context.
- `../matchboxd-strategy-analysis.md` contains the current strategic baseline.
