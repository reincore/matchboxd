# Matchboxd Product Orchestration Setup Guide

Use this guide to run the mostly-free advisory loop before adding n8n or another automation platform.

## 1. Create The Evidence Hub

1. Open `docs/product-orchestration/matchboxd-evidence-hub.xlsx`.
2. Import it into Google Sheets.
3. Rename the Google Sheet to `Matchboxd Evidence Hub`.
4. Keep the tab names unchanged.
5. Add row IDs manually using the prefixes in `evidence-hub-schema.md`.

## 2. Seed The First Week

Add:

- 5-10 friend feedback notes to `feedback_raw`.
- Current Cloudflare dashboard values to `analytics_weekly`.
- Current GitHub traffic/referrer values to `analytics_weekly` if available.
- 3 competitor notes to `competitor_watch`.
- One experiment row for a first repeat-use validation test.

## 3. Run The Manual Agents

Copy the relevant sheet rows plus the strategy docs into a manual AI session. Run the product agents in this order:

1. Feedback Analyst
2. Analytics Analyst
3. Market Scout
4. Experiment Designer
5. Product Director

Use `agent-playbook.md` for prompts and `weekly-memo-template.md` for the final output.

## 4. Update The Backlog

After the memo:

- Add only the top 1-3 recommended actions to `decision_backlog`.
- Require evidence row IDs for each action.
- Mark weak or speculative ideas as `needs_evidence`.
- Leave implementation work unstarted until a founder decision is marked `approved`.

## 5. Run Implementation

Only for approved `decision_backlog` rows:

1. Create an `implementation_queue` row with linked decision ID, brief, acceptance criteria, test plan, and telemetry impact.
2. Run Implementation Planner if the brief is not decision-complete.
3. Run Developer to make the focused code/docs change.
4. Run Tester against the acceptance criteria and default checks.
5. Run Verifier / Release Gate.
6. Add the result to `verification_log`.
7. Release only after founder approval.

## 6. When To Add Automation

Do not add n8n immediately. Add automation only when all are true:

- The weekly loop has run at least 3 times.
- The memo is producing useful decisions.
- Data entry or export work is repetitive.
- The automation can preserve evidence row IDs and caveats.

Preferred automation order:

1. Google Sheets formulas and filters.
2. Manual exports from PostHog and Cloudflare.
3. Google Apps Script or GitHub Actions for lightweight scheduled pulls.
4. Self-hosted n8n only if multi-step workflow orchestration becomes clearly useful.

## 7. What To Avoid

- Do not let agents auto-approve product direction.
- Do not let Developer, Tester, or Verifier change product strategy.
- Do not optimize for feature volume before repeat-use evidence.
- Do not build accounts, a social feed, a dating product, or an AI concierge from market research alone.
- Do not treat Cloudflare traffic as activation or retention.
- Do not capture raw usernames, full watchlists, or private user details in analytics.
