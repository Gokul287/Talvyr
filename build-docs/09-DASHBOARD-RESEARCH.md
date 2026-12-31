# Focused dashboard research

Checked: 2026-12-31. Status: primary-source design research. The focused [snapshot dashboard](../dashboard/README.md) is implemented; live API integration and product acceptance are pending.

## Recommendation and purpose

Build one small, read-only operator/reviewer dashboard over the existing Java API and PostgreSQL ledger after the scripted job path persists real results. Its purpose is to explain **what happened, why that verdict is authoritative, and where to inspect the evidence**. Python continues to execute and grade; Java remains responsible for job state, attempt ownership, result publication and redacted export. A dashboard must not become a second scheduler, grader or evidence store.

The user's dashboard request admits a narrow scope change from the [product specification's dashboard deferral](01-PRODUCT-SPEC.md#deferred-work): only the two views below as the human-facing form of the already-required report/export. A general analytics product stays deferred. Keep the CLI/API implementation order unchanged. The [architecture](02-ARCHITECTURE.md) and [first scripted slice](08-FIRST-SCRIPTED-SLICE.md) supply the domain contract; the external examples supply design patterns rather than new product requirements.

## Primary-source examples and decisions

These are first-party descriptions of practices or product interfaces, checked on the date above. They do not prove that Talvyr's implementation works. Adoption decisions in the last column are Talvyr design judgments.

| Example | Evidence from its owner | Adopt for Talvyr; defer |
| --- | --- | --- |
| **Big tech: Google SRE** | Google's monitoring chapter says dashboards should answer basic service questions. It identifies latency, traffic, errors and saturation, distinguishes symptoms from causes, and favors simple, comprehensible monitoring. [Monitoring Distributed Systems](https://sre.google/sre-book/monitoring-distributed-systems/) | Start from operator questions. Show queue age, running work, failure reasons and observed resource constraints when available. Link symptoms to recorded events. Defer a wall of JVM/host charts, automated root-cause inference and paging infrastructure. |
| **Frontier AI lab: Anthropic** | Anthropic distinguishes the final environmental outcome from what an agent says, and describes investing in eval-transcript viewers to tell agent failures from grader failures. Its eval-maintenance guidance calls for reading detailed records before trusting aggregate scores. [Demystifying evals for AI agents](https://www.anthropic.com/research/demystifying-evals-for-ai-agents) | Put trusted verdict, reason and bounded public diagnostics beside attempt history. Explain grader/infrastructure failure separately from a failed solution. Expose only permitted, redacted tool/output records; do not promise raw reasoning or hidden grading material. Defer LLM judges and transcript-analysis assistants. |
| **Modern startup tooling: Langfuse** | Langfuse describes dashboards built from traces, observations and scores, with metric/dimension/filter choices. Its product workflow links feedback to the exact trace and offers detailed investigation from filtered records. [Langfuse for Product Teams](https://langfuse.com/resources/engineering/langfuse-for-product-teams) | Reuse the interaction pattern: filter a compact result table, open one job, inspect its attempts and evidence. Keep quality, duration and cost distinct. Defer customizable widgets, annotation queues, user analytics and installing another observability platform. The source is a tooling example, not a dependency recommendation. |

No SDK, framework API or version-specific integration claim is made here; no new dependency is selected. Any later integration needs its own pinned-version documentation and compatibility check.

## Two views, each answering a specific question

### Run overview: can I trust this run's reported result?

Show one selected immutable plan/run with its task/fixture and code revision identifiers. Display counts and exact denominators before any chart:

- Planned and represented trials, including missing, blocked, cancelled and unscorable cases. Plan coverage comes from planned identifiers, not merely counting received jobs.
- Accepted/scorable trials and accepted/scheduled trials, using the architecture's distinct labels. Show `N/A` for a zero denominator.
- Outcome counts and `INCOMPLETE` when the architecture disallows capability comparisons. A completed execution does not establish a valid grade.
- Total attempts, abandoned attempts, pending cleanup and budget usage. Keep recorded cost, possible-cost reservations and unknown cost distinct. Scripted mode reports zero provider calls/cost when that is recorded; missing cost is not zero.

Below these facts, use a table: case/task, job state, trusted outcome, reason, attempt count, elapsed time and evidence link. Filter by state/outcome and task; allow a direct job-ID lookup. Empty, loading, failed-to-load and stale data states must be distinguishable. Show when the data was last retrieved.

For the first six-job slice, a table is more useful than trend charts. Do not infer model capability from scripted controls or invent statistical significance from this sample.

### Job detail: why did this job receive this outcome?

Show state and trusted verdict/reason separately. Display task, submission and grader identifiers, requested/observed runtime profile, timestamps, cleanup status and redacted evidence export. Distinguish a recorded diagnostic from an inferred cause; label missing observations explicitly.

Use an ordered attempt/event table with attempt ID, generation, state, outcome/reason and times. The interrupted reference case must visibly preserve the abandoned first attempt and replacement attempt. If a rejected stale-publication event is recorded, show it as such, never as another accepted result. Evidence from a superseded attempt must not replace the authoritative result.

Offer copyable IDs and a link to the existing authorized export. Do not put hidden assertions, credentials, unrestricted artifact paths or protected transcripts into the browser response. The server enforces these boundaries; hiding a panel is insufficient. Read-only viewing is sufficient for this scope; submission and cancellation can remain in the established operator flow.

## Implementation fit and boundaries

| Decision | Why it fits the current plan |
| --- | --- |
| Serve a small page from the Java application, using its existing frontend conventions if any; otherwise use basic HTML/CSS and minimal browser JavaScript. | A separate frontend service, Node runtime and deployment pipeline do not help establish verdict integrity or recovery. Choose a templating dependency only if the implementation needs it. |
| Query PostgreSQL through Java, with bounded read models. | Existing ownership, authorization, schema validation and redaction remain in one place. The browser receives no database access. |
| Add only the collection/run-summary read contract needed for the overview. | The proposed API already defines job detail and evidence export, but does **not** define job listing or a run summary. Do not pretend the overview can call an existing endpoint. Define pagination, scope and consistent denominator rules when implementing it. |
| Start with refresh and bounded polling while active jobs exist; stop polling a settled view. | One worker and a local reviewer flow do not justify WebSockets, streaming infrastructure or a second queue. Make polling failures visible. |
| Read public evidence on demand, bounded by the export rules. | Large logs should not be loaded into every overview row. Existing evidence storage stays authoritative. |
| Share the API's status/outcome/reason vocabulary. | Python must not gain UI-specific grading rules; the browser must not derive an authoritative verdict from stdout. |

The current implementation is limited to imported public snapshots and an explicitly labelled illustrative example. It has no live API connection. Static assets are ready to serve from Java without a production Node service. Timestamps, event logs, resource observations, actual evidence download and refresh/polling are deferred until their underlying facts and authorized read contracts exist. The current inspector shows supplied provenance identifiers, not evidence contents or proof of authoritative publication. Do not present example metrics as observed results or make dashboard integration a prerequisite for scripted bring-up.

## Concrete review checks

The [scripted slice](08-FIRST-SCRIPTED-SLICE.md#scripted-run) predicts **six jobs, seven attempts, five valid grades, three accepts and zero provider calls**. The overview should therefore show `3/5` valid-grade success and `3/6` end-to-end completion, with `INCOMPLETE` because the intentional `GRADER_ERROR` is unscorable. These are expected fixtures, not observed product results.

Verify the view against the persisted ledger/export, including the base and list-only failures, legitimate alternative fix, grader error and interrupted reference fix. Confirm both recovery attempts remain visible and regrading does not create an eighth execution attempt. Confirm missing cost and missing resource observations are displayed as unknown. Review a redacted export through the same access boundary used by the UI. Use these checks to validate reporting behavior; visual polish cannot establish grading isolation or lease correctness.

## Explicitly deferred

Custom dashboards, drag-and-drop chart builders, model leaderboards, live model comparisons, broad resource experiments, public hosting, multi-tenant administration, separate tracing storage, Prometheus/Grafana deployment, LLM explanations, notifications and new write controls remain outside this focused interface. Revisit a tool only when a measured operator question cannot be answered by the existing ledger, bounded evidence and two views.
