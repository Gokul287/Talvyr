# First scripted slice

Checked 2026-12-30. Start with `TAL-PY-002` and one worker. The fixture probe below reproduced the bug and exposed a gap in the upstream regression. Task admission and Talvyr acceptance are pending.

The job path starts in [scripted job bring-up](06-DELIVERY-OPERATIONS.md#scripted-job-bring-up). Recovery and replay close E0 in [lease recovery and offline regrading](06-DELIVERY-OPERATIONS.md#lease-recovery-and-offline-regrading). The full controls gate comes before untrusted execution in [grader isolation and failure handling](06-DELIVERY-OPERATIONS.md#grader-isolation-and-failure-handling).

| Priority | Build step | Evidence required to continue |
| --- | --- | --- |
| 1 | Freeze one fixture and its behavioral checks. | The base fails on empty input. The source-only reference and a separately authored valid patch pass. A list-only fix fails the empty-iterator case. A nonempty input containing `None` retains its documented behavior. |
| 2 | Submit these known inputs through one Java job API, PostgreSQL, one Python runner and the evidence export. Keep a single execution backend. | Every planned job has a recorded outcome, including one controlled grader error with no valid grade. Pin the task, image and grader, save the submission, and regrade it without a model call. Verify the trusted execution boundary before admitting untrusted submissions. |
| 3 | Kill the worker after it claims a scripted job and before result publication. Restart and exercise the stale-generation check at the result writer. | One job, two attempt records, one authoritative verdict. The old attempt remains visible and its result is rejected. A reviewer outside the team repeats the clean workflow and regrades the saved submission with the authorized pinned grader. |

Role A can start the Java API and PostgreSQL claim transaction while Role B builds the fixture and bounded runner response. Agree the [first handoff contract](02-ARCHITECTURE.md#first-slice-contract) before wiring the paths together. Use registered builder-supplied fixtures in a local development profile to test the plumbing before formal admission. Release acceptance requires an admitted fixture and the prescribed grading boundary.

Choose the backend at step 2. The previous Harbor pin resolves to the published [v0.32.0 release](https://github.com/harbor-framework/harbor/releases/tag/v0.32.0) from 2026-12-28. Its separate verifier is an environment boundary between phases. Inspect and test the trust boundary between submitted code and assertions within grading before adopting it. Require observable per-attempt outcomes and cleanup with Harbor retries disabled. If the adapter cannot satisfy the slice, record the failing check and use a narrow Docker runner with the same evidence contract. [Pinned verifier source](https://github.com/harbor-framework/harbor/blob/f507d64c702b793ce48b08ce11ab7c95d37b5fc3/src/harbor/verifier/verifier.py) · [Separate verifier contract](https://docs.harborframework.com/tasks/separate-verifier) · [Error classification](https://docs.harborframework.com/jobs/error-classification)

Defer a second task, a second backend, a resource comparison and paid model calls until the scripted slice is reproducible. The [release matrix](04-ACCEPTANCE-MATRIX.md) still governs release.

## Scripted run

| Registered case | Expected terminal outcome | Attempts |
| --- | --- | --- |
| Base | `FAILED_TESTS` on the declared empty-input behavior | 1 |
| Reference fix | `ACCEPTED`, including regressions | 1 |
| Independently authored valid fix | `ACCEPTED`, including regressions | 1 |
| List-only incomplete fix | `FAILED_TESTS` on the empty iterator after the source-path check passes | 1 |
| Injected non-retryable grader error | `GRADER_ERROR`, visible in the report without a valid grade | 1 |
| Reference fix interrupted after claim | `ACCEPTED` after recovery. First attempt abandoned, stale publication refused. | 2 |

Expected ledger for this QA run: six jobs, seven attempts, five valid grades, three accepts and zero provider calls. With one unscorable job, plan coverage shows all six jobs and the run is `INCOMPLETE` for any capability comparison. The scripted acceptance check passes when these outcomes match the expectations. Regrade the saved successful submission with the pinned grader and compare the verdict without creating another agent attempt.

## What the source evidence changes

| Decision | Primary evidence read | Limit |
| --- | --- | --- |
| Test an independently written valid fix and an ordinary incomplete fix. | OpenAI's 2026-07-08 SWE-Bench Pro audit found both overly strict tests and under-tested requirements. Google Passerine Table IV reported 68% test-plausible versus 24% manually validated among 50 test-order-dependent bugs under its 20-sample setup. [OpenAI audit](https://openai.com/index/separating-signal-from-noise-coding-evaluations/) · [Google study, 2025-01-13 v1](https://arxiv.org/html/2501.07531v1#S5) | Different tasks and protocols. The Talvyr iterator probe below is the local witness. |
| Pin fixture inputs and preserve infrastructure outcomes. | Terminal-Bench 2.1 repaired 28 of 89 tasks, including nine affected by external dependency drift despite pinned images. Anthropic's Terminal-Bench 2.0 experiment saw infrastructure errors fall from 5.8% to 2.1% between strict enforcement and 3x headroom, with no significant change in success over that range. [Terminal-Bench release, 2026-05-06](https://www.tbench.ai/news/terminal-bench-2-1) · [Anthropic study, 2026-02-05](https://www.anthropic.com/research/infrastructure-noise) | These measurements are specific to those benchmarks and environments. |
| Preserve attempt records and keep regrading distinct from rerunning the agent. | DeepMind's gbench pins its SWE dataset snapshot and records harness failures and per-sample agent artifacts. UK AISI Inspect documents retry and rescoring as separate operations. [DeepMind gbench, 2026-12-26 revision](https://github.com/google-deepmind/gbench/blob/84c603acc3b41804df137a25e7420266986366f8/docs/evals/copilot_bench_swe.md) · [Inspect log guide, read 2026-12-30](https://inspect.aisi.org.uk/eval-logs.html) | These implementations provide examples. Talvyr still needs its own durable recovery check. |

An independent source pass found the same grader risks and recommended a separate behavioral negative. No independent Talvyr replay has run. Exa surfaced Harbor, Anthropic and DeepMind sources before rate limiting some searches. Agent Reach's GitHub CLI route retrieved pinned source and release metadata.

## Fixture probe

Prediction before execution: the pinned base fails and the source-only fix passes under the same upstream `ReplaceTests`. The list-only control passes those tests but fails the empty-iterator check. The [upstream patch](https://github.com/more-itertools/more-itertools/commit/af341af7fd98bd77246930eed7260ee64f83201e) supplies the source and test changes separately.

| Case | Upstream `ReplaceTests` | Empty iterator, window 2 |
| --- | --- | --- |
| Base + regression tests | Exit 1. Three assertion failures in 10 tests. Returned `[None]` or `[9]` for empty lists. | Exit 1. Result `[None]`, one predicate call with `None`. |
| Source-only reference + same tests | Exit 0. 10 passed. | Exit 0. Empty result and zero predicate calls. |
| List-only early return + same tests | Exit 0. 10 passed. | Exit 1. Result `[None]`, one predicate call with `None`. |

Replay in a scratch directory with the two revisions from [the candidate register](pilot-tasks.json). Fetch both into a Git repository and extract the base with `git archive` into three directories. Produce path-specific diffs with `git diff <base> <fix> -- tests/test_more.py` and `git diff <base> <fix> -- more_itertools/more.py`. Apply the test diff to every directory from the scratch repository root using `git apply --directory=<case>`. Apply the source diff only to the reference. For the list-only control, insert an early return for `type(iterable) is list and not iterable` immediately before the padding iterator in `replace`.

Run each tree with Docker Linux Engine and the same image. The observed run used Docker 29.6.1 and Python 3.12.8. Pull the digest before running on a fresh host.

```powershell
$image = 'python@sha256:2199a62885a12290dc9c5be3ca0681d367576ab7bf037da120e564723292a2f0'
$tree = (Resolve-Path reference).Path  # Repeat for each case directory
$runner = @('run', '--rm', '--pull', 'never', '--network', 'none', '--read-only',
    '--user', '65534:65534', '--memory', '256m', '--cpus', '1', '--pids-limit', '64',
    '--env', 'PYTHONDONTWRITEBYTECODE=1', '--env', 'PYTHONPATH=/fixture/tests:/fixture',
    '--mount', "type=bind,source=$tree,target=/fixture,readonly", '--workdir', '/fixture',
    $image, 'timeout', '20s', 'python')
docker @runner -m unittest -v test_more.ReplaceTests
$check = 'from more_itertools import replace; calls = []; result = list(replace(iter(()), lambda *args: calls.append(args) or False, [9], window_size=2)); print((result, calls)); assert (result, calls) == ([], [])'
docker @runner -c $check
```

**Dead ends and contradicting evidence.** The first full discovery runs reached the 30-second timeout. The first narrow invocation passed both cases because its patch command inside the case directory skipped the test diff. Applying from the scratch repository root and checking both new test names corrected the setup. The receipt covers the focused tests and iterator control. Full regressions, the independently authored fix, Harbor compatibility, grading isolation and recovery remain open.
