# Talvyr dashboard

A read-only run overview and job inspector. It answers three questions: is the run complete enough to interpret, what failed, and which attempts/public identifiers support the recorded outcome? The design follows [Google SRE, Anthropic and Langfuse](../build-docs/09-DASHBOARD-RESEARCH.md).

## Run locally

Install Node.js 22 or newer, then from the repository root:

```sh
npm run dashboard
```

On PowerShell installations that block `npm.ps1`, use `npm.cmd run dashboard`. Open **http://127.0.0.1:4173**. Stop with Ctrl+C. There are no npm dependencies or build step. This loopback-only Node server previews static files; it is not the Java control plane or a production service.

The initial view uses **example data**, derived from the six expected cases in the [scripted slice](../build-docs/08-FIRST-SCRIPTED-SLICE.md#scripted-run). Its IDs, cleanup states, provenance placeholders and costs are illustrative. It does not record a new execution, verify a verdict, or satisfy product acceptance gates.

Use **Import public report** to open a JSON snapshot matching [example.json](example.json). Imports remain in browser memory and are labelled unverified. Search by case, job/trial ID or reason, filter by outcome/state, and select a case to inspect attempt generations, cleanup and public provenance. Escape or Close dismisses the inspector. **Export snapshot** saves the entire loaded report, irrespective of table filters; it does not fetch or regrade an evidence bundle. Reloading restores the example.

## Fit with the planned architecture

This is the human-facing implementation of the planned read-only report. HTML, CSS and browser modules can be copied unchanged into Spring Boot's static resources under `dashboard/`, then served at `/dashboard/index.html`. Node is needed only for this development preview and tests. Java/PostgreSQL remains authoritative; Python execution/grading is unchanged. There is no separate datastore, queue, scheduler, tracing platform or frontend framework.

The planned API currently exposes single-job status and evidence export, but no run summary. This implementation deliberately uses imported snapshots until the Java ledger exists. No Java endpoint, database integration, authentication, live polling, container enforcement or actual evidence download is implemented here. Do not treat this as live monitoring. When persisted reporting exists, Java should construct the snapshot below from a consistent, owner-scoped read of the frozen plan and ledger. Fetch that snapshot through the same authenticated origin; no browser database connection. Add refresh/error/timestamp behavior when that connection is implemented.

## Public dashboard snapshot v1

This is a **dashboard projection**, separate from the full public evidence bundle and the Java/Python execution handoff. Its canonical validator is [report.mjs](report.mjs). Every listed field is required; unknown fields are rejected at every object level. This prevents accidentally round-tripping extra private fields, but cannot detect secrets placed inside allowed strings. The producer must redact and authorize the source records before exporting them.

| Field | Contract |
| --- | --- |
| `schema_version` | Integer `1` |
| `run_id`, `task_id` | Nonempty strings, max 160 characters; v1 supports one task per report |
| `mode` | `SCRIPTED` or `MODEL` |
| `plan_trial_ids` | Frozen set of unique planned IDs; at most 2,000 |
| `jobs` | At most one recorded job per planned ID; a missing job stays in the plan denominator |

Each job contains:

| Field | Contract |
| --- | --- |
| `id`, `trial_id`, `case_name` | Nonempty job ID, planned trial ID and case label; max 160 characters |
| `state` | Existing Java state-machine vocabulary |
| `outcome` | Existing trusted outcome vocabulary for `COMPLETED`; `null` for other states |
| `reason` | Required redacted public reason, max 1,000 characters |
| `attempts` | Up to 100 attempts with unique `id` and positive integer `generation`, state (`RUNNING`, `FINISHED`, `ABANDONED`, `SUPERSEDED`, `CANCELLED`) and `cleanup` (`COMPLETE`, `PENDING`, `FAILED`, `UNKNOWN`) |
| `evidence` | `null` when unavailable; otherwise `fixture_version`, `submission_digest`, `grader_digest`, `runner_digest` (nonempty strings, max 256) and positive integer `publication_generation` |
| `cost_usd`, `reserved_usd` | Finite nonnegative numbers, or `null` if unknown. Kept separate; not an admission/budget-enforcement calculation |
| `provider_calls` | Nonnegative safe integer, or `null` if unknown |

Imports are limited to 5 MiB. Text is rendered using DOM text nodes, not HTML. No report-provided paths or URLs are executed or followed. Digests are displayed as supplied identifiers, not checked against artifacts. The publication generation can differ from the producing attempt during finalizer takeover; the interface does not infer fencing from these fields. Timestamps, events, elapsed time and resource observations are omitted until the backend supplies measured values through a versioned extension. Missing provenance is explicit.

Valid-grade success is accepted/scorable, where scorable means `ACCEPTED`, `FAILED_TESTS`, `POLICY_REJECTED`, `RESOURCE_EXHAUSTED` or `TIMED_OUT` with at least one recorded execution attempt. A completed outcome without attempts remains visible as reported, but is excluded from valid grades and accepted totals and leaves the run incomplete. End-to-end completion is accepted/all frozen planned trials. A report with missing, nonterminal, blocked, cancelled or unscorable trials is incomplete for capability claims. An empty plan is incomplete and both rates display a dash. Table filters never change headline metrics or the exported plan.

## Why the dashboard distinguishes missing records from zero usage

An unknown value applies only to the field in question. A job can have a recorded verdict of `ACCEPTED` even if its cost is unavailable.

| What the snapshot shows | Dashboard label | Why |
| --- | --- | --- |
| A planned trial has no job record | **No job recorded** | The snapshot cannot establish whether execution started. |
| A job is `QUEUED` with zero attempts | **Not started yet** | A job can return to the queue after a crash, so the dashboard also checks attempt history. |
| A planned job is missing or a usage field is unavailable | **Not recorded** | A missing job leaves all three usage totals uncertain. A missing field affects only its own total. |
| Every planned job records zero for a given field | **$0.00** or **0** | The records support a zero total for that field. |

For example, if five of six planned jobs each report zero provider calls, the inspector still shows zero for each of those five jobs. The sixth job could have made a call, so the run total reads **Not recorded**.

See [Guna’s review on PR #1](https://github.com/Gokul287/Talvyr/pull/1#issuecomment-8256940944) and the [accounting fix](https://github.com/Gokul287/Talvyr/commit/212702450080cafa3b47e98ed0c8c1fa63a7439c).

## Verify

```sh
npm test
```

Tests cover the six-case accounting, incomplete/empty plans, missing trials, nonterminal states, unknown costs, schema validation and duplicate results. Browser checks should include desktop/mobile layouts, keyboard focus and inspector dismissal, filtering, a valid imported snapshot, an invalid import preserving the prior view, and export retaining the full plan. These verify the dashboard only; Java persistence, isolation, fencing, authorization and independent reproduction retain their existing release gates.

Verification recorded 2026-12-31: all seven Node tests passed. Automated Playwright checks against local Chrome passed for desktop (1440 px) and mobile (390 px), both recovery attempts, Escape/Close dismissal, full-plan export under a filter, search/outcome filtering, invalid imports preserving prior data, missing trials, unknown cost, literal rendering of HTML-like public text, empty plans, keyboard-triggered import and denial of files outside the preview allowlist. Desktop/mobile screenshots were also visually reviewed. These used the example/import fixtures, not a running Java/PostgreSQL system.

PR review follow-up: all 10 Node tests passed after reproducing both reported accounting defects with failing regressions. Targeted Chrome checks passed for partial/all missing job records showing **Not recorded**, a reported acceptance without attempts remaining incomplete and excluded from valid grades, and a queued job with no attempts showing **Not started yet** while preserving explicitly recorded zero usage.
