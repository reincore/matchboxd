# Matchboxd Product Event Contract

This contract defines the product analytics surface before instrumentation work begins. PostHog Free is the default product analytics destination; Cloudflare remains the traffic and proxy-health source.

## Principles

- Track behavior, not private taste profiles.
- Do not capture raw Letterboxd usernames in analytics. Use short-lived, non-reversible session or pair identifiers if attribution is needed.
- Do not capture full film lists, full result payloads, or free-text feedback in product analytics. Store qualitative feedback in the evidence hub.
- Keep event names stable and snake_case.
- All event properties should be low-cardinality unless explicitly marked as counts or booleans.

## Common Properties

Attach these when available:

| Property | Type | Notes |
|---|---|---|
| `session_id` | string | Anonymous browser/session identifier. |
| `app_version` | string | Build or release identifier when available. |
| `country` | string | Detected or selected JustWatch country code. |
| `source` | string | `app`, `fake_door`, `feedback`, `share`, or similar source context. |
| `route` | string | `landing`, `pair-loading`, or `pair-results`. |

## Core Events

| Event | When | Required Properties |
|---|---|---|
| `landing_view` | Landing page is viewed. | `route` |
| `pair_start` | User submits two valid Letterboxd usernames. | `route` |
| `pair_success` | Pairing completes with a result. | `overlap_count`, `watchlist_a_count`, `watchlist_b_count`, `candidate_count`, `duration_ms` |
| `pair_failure` | Pairing fails. | `failure_type`, `duration_ms` |
| `results_filter_changed` | Any result filter, sort, or country value changes. | `filter_name`, `filter_value` |
| `justwatch_click` | User clicks a JustWatch search link. | `country`, `item_source`, `has_year`, `position` |
| `restart_clicked` | User restarts from header/results flow. | `route` |
| `performance_metric` | App records aggregate timing or count metrics. | `metric_name`, aggregate counts or durations only |

## Future Events

Implement these only when the corresponding UI exists:

| Event | When | Required Properties |
|---|---|---|
| `feedback_submitted` | User submits lightweight usefulness feedback. | `rating`, `context` |
| `share_clicked` | User clicks native/share-card/share-link action. | `share_type`, `result_count` |
| `save_pair_clicked` | User clicks a fake door or real save-pair action. | `mode` |
| `add_friend_clicked` | User clicks a fake door or real group-expansion action. | `mode` |

## Failure Types

Use these values for `pair_failure.failure_type`:

- `missing_profile`
- `private_watchlist`
- `proxy_error`
- `letterboxd_blocked`
- `parse_error`
- `empty_watchlist`
- `same_user`
- `invalid_username`
- `unknown`

## Implementation Notes

- Add a small analytics wrapper rather than calling PostHog directly from components.
- The wrapper should no-op when analytics is not configured.
- Keep tests focused on event calls at interaction boundaries, not PostHog internals.
- Update this contract before adding new event names or properties.

## Acceptance Criteria For Instrumentation

- Landing view, pair start, success, failure, filter changes, JustWatch clicks, and restart clicks can be observed in PostHog.
- Event payloads do not include raw usernames or full film lists.
- Tests cover at least one happy path, one failure path, one filter event, and one JustWatch click event.
- Weekly exports can populate `analytics_weekly` without manual event-name translation.
