# Talvyr build documents

Updated: 2026-12-30. Status: implementation plan with a focused fixture probe. Application implementation and product acceptance tests have not started.

Outcome: an outside engineer can reproduce a correct patch passing, a declared cheating patch failing, and recovery from a worker crash, with inspectable evidence.

## Implementation order

| Work | Target | Evidence to continue |
| --- | --- | --- |
| [Scripted job bring-up](06-DELIVERY-OPERATIONS.md#scripted-job-bring-up) | Weeks 1–2 | Base, reference and incomplete-fix outcomes persist through the real job path. |
| [Lease recovery and offline regrading](06-DELIVERY-OPERATIONS.md#lease-recovery-and-offline-regrading) | Weeks 3–4 | One verdict survives takeover, both attempts remain visible and the saved submission regrades. |
| [Grader isolation and failure handling](06-DELIVERY-OPERATIONS.md#grader-isolation-and-failure-handling) | Weeks 5–6 | Measured limits, permission denials, cleanup and the declared controls pass. |
| [CI and restore rehearsal](06-DELIVERY-OPERATIONS.md#ci-and-restore-rehearsal) | Weeks 7–8 | Clean CI and an exercised restore reproduce the expected records. |
| [Independent release qualification](06-DELIVERY-OPERATIONS.md#independent-release-qualification) | Weeks 9–10 | An outside engineer runs the workflow and records the result. |
| [Defect buffer and optional experiments](06-DELIVERY-OPERATIONS.md#defect-buffer-and-optional-experiments) | Weeks 11–12 | Resolve remaining defects or record an admitted pilot or deferral. |

See the [end-state workflow](06-DELIVERY-OPERATIONS.md#end-state-workflow) for how execution, recovery and reviewer evidence fit together.

## Reference documents

| Document | Decision it supports |
| --- | --- |
| [First scripted slice](08-FIRST-SCRIPTED-SLICE.md) | First implementation work, exact checkpoints and recorded fixture evidence |
| [Product specification](01-PRODUCT-SPEC.md) | What we are building, for whom, and what completion means |
| [Architecture and contracts](02-ARCHITECTURE.md) | Interfaces, identities, persisted state, retries and scoring |
| [Security and grading](03-SECURITY-GRADING.md) | Threat boundary, correct grading and adversarial controls |
| [Acceptance matrix](04-ACCEPTANCE-MATRIX.md) | Every P0/P1/P2 requirement, its owner and pass/fail evidence |
| [Experiments and budget](05-EXPERIMENTS-BUDGET.md) | Task selection, experimental claims, API and infrastructure limits |
| [Implementation and operations](06-DELIVERY-OPERATIONS.md) | Implementation order, exit evidence, diagrams and operating procedures |
| [Sources and decisions](07-SOURCES-DECISIONS.md) | Primary evidence, working defaults and unresolved execution gates |
| [Requirements register](requirements.json) | Machine-readable priorities and evidence status |
| [Pilot task candidates](pilot-tasks.json) | Exact upstream base/fix revisions and admission checks |

## Confirmed constraints

| Item | Confirmed value |
| --- | --- |
| Purpose | Reviewer-ready hiring portfolio demonstrating both roles |
| Team | Two people; user owns Python evaluation, teammate owns Java/backend infrastructure |
| Time | 10-12 weeks, 10 focused hours/person/week, including learning and cross-review |
| Team effort | 200-240 hours total |
| Languages | Java and Python |
| Hardware | No GPU requirement |
| First live API experiment | Maximum $25 total, including its retries |
| Infrastructure | Maximum $25/month, separately from the API experiment |
| Reuse | Existing products/components may be used; no purchases or public deployments have been performed |

## Priority summary

| Priority | Must address | Release rule |
| --- | --- | --- |
| P0 | Runtime preflight, job correctness, trusted grading, access boundaries, negative controls, scoring and cost limits | All P0 evidence must pass |
| P1 | CI, reproducibility, operations, backup/restore, dependency/license review, scoped research and usable reports | Core P1 release gates must pass; optional live research may be deferred explicitly |
| P2 | Independent reproduction and a concise technical report; optional expansion | Independent reproduction is required for the agreed portfolio outcome; optional expansion is deferred |

All priority areas are specified here. This does not mean they are implemented or tested. `PLANNED` is not a passing result. Completion requires an artifact, a recorded command/result and independent review where stated.

## Working design

Use verdict integrity and crash recovery as the primary v1 scope, with resource sensitivity as a secondary pilot. Java owns the job and attempt ledger in PostgreSQL. Python runs the fixture and returns grading evidence. One worker claims jobs from PostgreSQL. Use the Harbor-compatible task format and qualify one execution backend before integrating it.

## Current machine observation

Docker Desktop is installed and its engine responded during the latest read-only probe: Linux Engine 29.1.3, cgroups v2, 8 reported CPUs and approximately 3.74 GiB engine RAM. Host RAM is approximately 7.8 GiB. A previous daemon connection failure was followed by this successful check.

The first fixture probe ran in bounded containers. Product-level CPU/RAM/PID/network enforcement is untested. The engine's reported CPU count is not a guarantee of exclusive CPU access. A 4 GiB sandbox profile needs a larger engine/host allocation, plus room for the control plane, database and runtime overhead.

## Start implementation

Role B starts by turning the [TAL-PY-002 probe](08-FIRST-SCRIPTED-SLICE.md#fixture-probe) into a repeatable regression fixture. Role A starts the loopback Java API, PostgreSQL job and attempt tables, and a worker claim. The roles can work in parallel once the [first handoff contract](02-ARCHITECTURE.md#first-slice-contract) is agreed. The first integration target is a recorded base failure and reference pass through the real path. The [release matrix](04-ACCEPTANCE-MATRIX.md) tracks the remaining gates.

No code, infrastructure provisioning, external publication or paid model call is authorized merely by a document saying it is planned.

## Documentation verification

Both JSON registers and the 21 requirement rows define the acceptance baseline. The six scripted cases account for seven attempts, five valid grades and three accepts. See the [PR verification record](https://github.com/Gokul287/Talvyr/pull/1) for documentation checks.

The earlier baseline received an independent documentation review. Product execution, runtime isolation and recovery remain unverified.
