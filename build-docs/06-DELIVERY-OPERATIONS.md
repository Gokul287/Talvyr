# Implementation and operations

Plan for 200 team hours over ten weeks. Use the optional final two weeks as a 40-hour buffer for defects, independent reproduction and an admitted research pilot. Testing and cross-review are included in these hours.

Role A owns Java, PostgreSQL and runtime controls. Role B owns Python, grading and evidence. The [acceptance matrix](04-ACCEPTANCE-MATRIX.md) defines the full checks. Some checks start before their full acceptance conditions can be exercised. Resolve a failed check before starting work that depends on it.

## Scripted job bring-up

**Weeks 1-2, 40 team hours.** Agree the [Java/Python handoff](02-ARCHITECTURE.md#first-slice-contract). A builds loopback submission and atomic PostgreSQL job claims. B turns the [fixture probe](08-FIRST-SCRIPTED-SLICE.md#fixture-probe) into a repeatable check and qualifies one execution backend. Integrate using registered builder-supplied cases.

```mermaid
flowchart LR
    Contract["Agree job and attempt fields"] --> Java["A: Submit and claim job"]
    Contract --> Python["B: Reproduce fixture and check backend"]
    Java --> Run["Execute known cases through the job path"]
    Python --> Run
    Run --> Evidence["Persist verdict and provenance"]
```

**Exit.** Base and list-only patch fail on the expected behavior, the reference passes, and all three outcomes persist with their fixture, submission and attempt identities. Record unfinished admission checks. **Gate:** P0-02.

## Lease recovery and offline regrading

**Weeks 3-4, 40 team hours.** A finishes idempotent intake and lease takeover with fenced publication. B qualifies the independently authored fix and existing regressions, exports the ledger, and regrades the saved submission. Use the six [scripted cases](08-FIRST-SCRIPTED-SLICE.md#scripted-run) to close E0.

```mermaid
flowchart LR
    Claim["Claim generation 1"] --> Crash["Stop worker before publication"]
    Crash --> Recover["Restart and claim generation 2"]
    Recover --> Inject["Test sends a generation 1 result"]
    Inject --> Fence["Reject stale result"]
    Recover --> Commit["Publish generation 2 result"]
    Fence --> Export["Export both attempts and one verdict"]
    Commit --> Export
    Export --> Regrade["Regrade with the pinned grader"]
```

**Exit.** Six jobs, seven attempts, five valid grades, three accepts and zero provider calls. The abandoned attempt remains visible, the stale result is refused, and regrading reproduces the saved verdict. Show duplicate intake resolves to one job. **Gates:** P0-03, P0-05, P1-02. Begin P0-04 and P0-09 here.

## Grader isolation and failure handling

**Weeks 5-6, 40 team hours.** A measures the Linux limits and exercises cancellation, cleanup, recovery and budget controls with a fake provider where needed. B proves the separation between submitted code, trusted assertions and the result writer. Run the [declared control suite](03-SECURITY-GRADING.md#adversarial-and-positive-control-suite) to close E1.

```mermaid
flowchart LR
    Preflight["Measure limits and verify denied access"] --> Controls["Exercise control cases"]
    Separation["Verify grader and writer permissions"] --> Controls
    Controls --> Records["Record outcomes, attempts and cleanup"]
    Records --> Gate{"Required controls pass?"}
    Gate -->|Yes| Admission["Admit untrusted execution"]
    Gate -->|No| Correct["Correct and rerun the failed check"]
```

**Exit.** Declared permissions and control outcomes pass. Injected failures, cancellation, exhausted attempts and finalizer recovery leave a complete ledger and a recorded cleanup or error. **Gates:** P0-01, P0-04, P0-06 through P0-10.

## CI and restore rehearsal

**Weeks 7-8, 40 team hours.** A wires clean CI, health checks, backup and restore. B exercises the operator workflow and joins A on dependency, license and evidence review.

```mermaid
flowchart LR
    Clean["Clean Linux checkout"] --> CI["Run scripted workflow against PostgreSQL"]
    CI --> Backup["Back up database and evidence"]
    Backup --> Restore["Restore into a fresh environment"]
    Restore --> Verify["Verify verdicts, references and health"]
```

**Exit.** CI reproduces the scripted outcomes. The restored system can read and verify its evidence, and the documented operator commands work from a clean setup. **Gates:** P1-01, P1-03 through P1-05, P1-07.

## Independent release qualification

**Weeks 9-10, 40 team hours.** A and B prepare the pinned baseline comparison and handoff. B records the experimental protocol or deferral and drafts the evidence report. An outside engineer runs the scripted lifecycle, checks the crash history and regrades with authorized grader access.

```mermaid
flowchart LR
    Bundle["Pinned inputs and run instructions"] --> Outside["Outside engineer runs the suite"]
    Outside --> Receipt["Independent receipt with observed results"]
    Baseline["Run the pinned comparison baseline"] --> Report["Review evidence and limits"]
    Receipt --> Report
    Report --> Release["Decide local release against the register"]
```

**Exit.** Every mandatory gate has evidence, the independent receipt is recorded, and the report accounts for deviations, failed runs and any deferred research. **Gates:** P1-06, P1-08, P2-01 and P2-02.

## Defect buffer and optional experiments

**Weeks 11-12, Up to 40 team hours.** Use the buffer for unresolved release gates first. Run the optional [cost and resource pilots](05-EXPERIMENTS-BUDGET.md#experiment-sequence) only after the scripted path is reproducible and the task, budget, hardware and protocol checks pass.

```mermaid
flowchart LR
    Buffer["Buffer available"] --> Open{"Release gates still open?"}
    Open -->|Yes| Fix["Resolve and repeat the affected gate"]
    Fix --> Open
    Open -->|No| Pilot{"Pilot prerequisites met?"}
    Pilot -->|Yes| Run["Run bounded pilot and report results"]
    Pilot -->|No| Defer["Record the deferral"]
```

**Exit.** Record the corrected evidence, a scoped pilot report or the reason for deferral. **Optional:** P2-03 governs expansion beyond the scoped pilot.

## End-state workflow

PostgreSQL owns job, attempt and verdict records. Stage and validate evidence before publishing the verdict. The export reads evidence through committed references. Protected grading inputs stay outside the submitted-code worker and public export.

```mermaid
flowchart LR
    Operator["Operator submits a registered case"] --> API["Java loopback API"]
    API --> DB[("PostgreSQL job and attempt ledger")]
    DB --> Worker["One worker claims the current generation"]
    Worker --> Runner["Python runner"]
    Runner --> Sandbox["Bounded submitted-code execution"]
    Sandbox --> Grader["Trusted grader checks observations"]
    Private["Protected grader inputs"] --> Grader
    Grader --> Evidence[("Stage and validate evidence")]
    Evidence --> Writer["Generation-checked result writer"]
    Writer --> DB
    DB --> Export["Status and evidence export"]
    Evidence -->|Committed references only| Export
    Export --> Reviewer["Independent reviewer"]
    Reviewer --> Replay["Offline regrade"]
    Private --> Replay
    Worker -. "Lease expires after crash" .-> DB
```

## Planned command interface

The read-only [dashboard preview](../dashboard/README.md) now runs with `npm run dashboard` (`npm.cmd run dashboard` in PowerShell). It uses example data or imported snapshots, with no live backend. Its checks cover report presentation only and do not close any execution or release gate. Serve its static assets from Java and connect the owner-scoped report projection when persisted reporting exists; retain the implementation order above.

These are interface requirements, not commands that currently run:

| Planned command | Required behavior |
| --- | --- |
| `talvyr doctor` | Report supported runtime/policies and refuse unsupported profiles |
| `talvyr verify --suite smoke --mode scripted` | Run the model-free acceptance suite and export a run ID/result |
| `talvyr status <job-id>` | Show state, attempts, public outcome and reason |
| `talvyr cancel <job-id>` | Request cancellation and report cleanup completion/failure |
| `talvyr explain <job-id>` | Explain the verdict using public evidence without revealing private assertions |
| `talvyr export <run-id>` | Produce a redacted, versioned reviewer bundle |
| `talvyr regrade <bundle>` | Recompute a saved submission's verdict with the pinned grader, without a model call |
| `talvyr compare <frozen-plan>` | Run/report a pre-registered comparison only after budget/admission gates |

Document actual implemented commands in the product README when they exist. Do not ship the planned examples as a working quickstart.

Offline regrading requires both the public bundle and authorized access to the pinned trusted grader image/protected assertions. Supply that material through a separate restricted channel to the independent reviewer, record its digest and keep it outside agent mounts. A public export alone supports inspection, not a claim that hidden checks can be rerun without their grader. Missing protected material must produce an explicit prerequisite error.

## CI and release checks

- Unit tests for policy decisions and validation, plus integration tests against real PostgreSQL for idempotency, transactions and fencing.
- Linux-container tests for resource/network permissions, grader boundaries, positive/negative cases, cancellation and restart cleanup.
- Schema/contract checks between Java and Python; version incompatibilities fail explicitly.
- Dependency/image and secret scanning, upstream license inventory, dependency pins and a documented update/requalification process.
- Run security controls with fake seeded secrets. Do not expose real credentials to untrusted pull-request code or test artifacts.
- A clean scripted acceptance job is the release gate. Paid model calls are an explicit separate workflow with budget admission, not an automatic requirement on every pull request.

## Operations runbooks to implement and exercise

| Event | Required operator action and evidence |
| --- | --- |
| Preflight fails | Show the unsupported control/profile and next action; do not weaken enforcement silently |
| Worker dies | Preserve attempt, reconcile owned resources, fence old generation, apply retry policy and retain cost reservation |
| Model request status is unknown | Stop unsafe replay, retain reservation, record provider request metadata and reconcile before further spend |
| Job is cancelled | Persist request, stop owned process/container groups, record cleanup and prevent a late commit |
| Disk/log/evidence cap reached | Stop the affected work, preserve a bounded diagnostic record, perform policy-driven cleanup |
| Service/database restarts | Recover unfinished events/leases, identify missing/staged evidence and orphan resources, publish no fabricated terminal result |
| Backup restored | Restore compatible database and evidence snapshots; verify their references/digests, permissions and interrupted-job handling |
| Dependency changes | Pin the update, rerun affected contracts/control cases and record any changed verdict or performance |
| Rollback needed | Use a rehearsed migration/restore path; stop jobs if old code cannot interpret the current schema |
| Cloud experiment ends | Export evidence, remove disposable compute and inventory any separately billed retained resources |

Liveness and readiness must be distinguishable. Metrics include queued/running jobs, abandoned attempts, cleanup failures, outcome counts, API reservation/actual cost, resource exhaustion and evidence-export errors. Logs carry experiment/job/attempt IDs and exclude credentials/private assertions.

Retention and backup intervals are configurable. Select values after measuring artifact sizes and the recovery objective; before release, record the chosen values and prove cleanup never removes evidence still referenced by a retained run. No retention interval or recovery-time target is a measured promise yet.

## Independent handoff

Provide prerequisites, pinned revision/images, the actual one-command scripted acceptance path, expected case outcomes, public evidence layout, known limits and a cleanup command. The reviewer records their machine/runtime and actual result, including failures. The user arranges contact; no automated outward message is authorized by this plan.

## Release decision

Release locally only when every mandatory requirement in [the register](requirements.json) passes and the outside reproduction is recorded. Keep publication, public hosting, procurement and discretionary additional spend as explicit actions. The release report lists unrun studies and deferred expansion; it does not present planned numbers as results.
