# Matchboxd Evidence Hub Schema

This schema describes the Google Sheets evidence hub template. Keep column names stable so manual AI prompts, exports, and future automation can reference rows consistently.

## `feedback_raw`

| Column | Description |
|---|---|
| `feedback_id` | Stable row ID, for example `FB-001`. |
| `date` | Date feedback was collected. |
| `source_type` | `friend`, `interview`, `social`, `support`, `self_observation`, or `other`. |
| `source_detail` | Person/channel/context, kept lightweight. |
| `segment` | `couple`, `friend_group`, `film_nerd`, `letterboxd_user`, `club`, `unknown`, or similar. |
| `verbatim_or_summary` | Direct quote or faithful summary. |
| `need_or_pain` | Product need, pain, or desired outcome. |
| `feature_request` | User's requested solution, if any. |
| `repeat_use_signal` | `none`, `weak`, `medium`, or `strong`. |
| `evidence_strength` | `low`, `medium`, or `high`. |
| `tags` | Comma-separated themes. |
| `follow_up_question` | Question to ask next. |
| `linked_decision_id` | Optional backlink to `decision_backlog`. |

## `analytics_weekly`

| Column | Description |
|---|---|
| `week_start` | Monday or local week start. |
| `week_end` | Week ending date. |
| `source` | `cloudflare_zone`, `cloudflare_worker`, `github_insights`, `posthog`, or `manual`. |
| `visitors` | Visitors when available. |
| `pageviews` | Pageviews/requests when available. |
| `pair_starts` | PostHog event count once instrumented. |
| `pair_successes` | PostHog event count once instrumented. |
| `pair_failures` | PostHog event count once instrumented. |
| `justwatch_clicks` | PostHog event count once instrumented. |
| `feedback_submissions` | Feedback count once implemented. |
| `share_clicks` | Share/fake-door click count once implemented. |
| `save_pair_clicks` | Save-pair/fake-door click count once implemented. |
| `add_friend_clicks` | Add-friend/fake-door click count once implemented. |
| `notable_anomalies` | Short interpretation or anomaly note. |
| `data_quality_notes` | Missing data, caveats, or dashboard limitations. |

## `competitor_watch`

| Column | Description |
|---|---|
| `competitor_id` | Stable row ID, for example `CW-001`. |
| `date_observed` | Date observed. |
| `competitor` | Product/company/tool name. |
| `category` | `letterboxd`, `streaming_discovery`, `group_decision`, `watch_party`, `ai_recs`, `film_club`, or similar. |
| `observation` | What changed or what matters. |
| `source_url` | Plain URL for auditability. |
| `threat_level` | `low`, `medium`, or `high`. |
| `opportunity` | Cheap opportunity or learning for Matchboxd. |
| `implication` | Product implication. |
| `linked_experiment_id` | Optional backlink to `experiments`. |

## `experiments`

| Column | Description |
|---|---|
| `experiment_id` | Stable row ID, for example `EXP-001`. |
| `status` | `idea`, `planned`, `running`, `complete`, `paused`, or `killed`. |
| `hypothesis` | What the experiment is meant to prove or disprove. |
| `target_segment` | Segment being tested. |
| `minimum_implementation` | Smallest reversible version. |
| `primary_metric` | Metric that decides the test. |
| `success_threshold` | Continue threshold. |
| `kill_threshold` | Stop threshold. |
| `start_date` | Start date. |
| `end_date` | End date. |
| `result_summary` | Result after completion. |
| `decision` | `ship_next`, `iterate`, `pause`, `kill`, or blank. |
| `linked_evidence_ids` | Relevant feedback, analytics, or competitor row IDs. |

## `decision_backlog`

| Column | Description |
|---|---|
| `decision_id` | Stable row ID, for example `DB-001`. |
| `priority` | `P1`, `P2`, `P3`, or `icebox`. |
| `status` | `proposed`, `approved`, `rejected`, `needs_evidence`, `in_progress`, or `done`. |
| `decision_or_backlog_item` | Product action, research task, or implementation candidate. |
| `decision_type` | `research`, `analytics`, `feature`, `positioning`, `ops`, or `technical_risk`. |
| `rationale` | Why this matters now. |
| `evidence_ids` | Source rows, doc links, or assumptions. |
| `confidence` | `low`, `medium`, or `high`. |
| `owner` | Person responsible. |
| `due_date` | Target date. |
| `next_action` | Immediate next step. |

## `implementation_queue`

| Column | Description |
|---|---|
| `implementation_id` | Stable row ID, for example `IMP-001`. |
| `decision_id` | Approved `decision_backlog` row ID. |
| `status` | `planned`, `in_progress`, `implemented`, `testing`, `verification`, `ready_for_release`, `released`, `blocked`, or `rolled_back`. |
| `implementation_brief` | Decision-complete build brief. |
| `acceptance_criteria` | Observable criteria that must pass. |
| `test_plan` | Commands, manual checks, and edge cases. |
| `telemetry_impact` | Events or metrics added/changed, or `none`. |
| `developer_owner` | Person/agent implementing. |
| `tester_owner` | Person/agent testing. |
| `verifier_owner` | Person/agent verifying. |
| `started_at` | Start date. |
| `completed_at` | Completion date. |
| `pr_or_commit` | PR, commit, or local change reference. |
| `notes` | Caveats, blockers, or rollback notes. |

## `verification_log`

| Column | Description |
|---|---|
| `verification_id` | Stable row ID, for example `VER-001`. |
| `implementation_id` | Linked `implementation_queue` row ID. |
| `date` | Verification date. |
| `verifier_role` | `tester`, `verifier`, `founder`, or `external`. |
| `checks_run` | Checks, commands, browser QA, or review steps. |
| `acceptance_status` | `pass`, `pass_with_caveats`, `fail`, or `blocked`. |
| `issues_found` | Bugs, regressions, or caveats. |
| `release_recommendation` | `ready`, `ready_with_caveats`, `not_ready`, or `blocked`. |
| `post_release_metric` | Metric to watch after release. |
| `linked_decision_id` | Original decision ID. |

## Validation Rules

- Every `decision_backlog` row should include `evidence_ids`.
- Every `implementation_queue` row should link to an approved `decision_backlog` row.
- Every release should have at least one `verification_log` row.
- Every completed experiment should have `result_summary` and `decision`.
- Every competitor row should include a source URL unless it is explicitly a founder observation.
- Weekly memo recommendations should cite row IDs, not only sheet names.
