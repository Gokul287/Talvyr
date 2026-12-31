import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { validateReport, summarize, filterJobs } from "./report.mjs";

const fixture = JSON.parse(
  await readFile(new URL("./example.json", import.meta.url), "utf8"),
);
const copy = () => structuredClone(fixture);

test("scripted plan keeps the grader error and recovery in the denominators", () => {
  const report = validateReport(copy());
  const stats = summarize(report);
  assert.equal(stats.planned, 6);
  assert.equal(stats.recorded, 6);
  assert.equal(stats.attempts, 7);
  assert.equal(stats.graded, 5);
  assert.equal(stats.accepted, 3);
  assert.equal(stats.complete, false);
  assert.equal(stats.abandoned, 1);
  assert.equal(stats.unscorable, 1);
  assert.equal(stats.providerCalls, 0);
  assert.equal(stats.outcomes.GRADER_ERROR, 1);
});

test("missing trials stay in the frozen plan; filtering does not change totals", () => {
  const report = copy();
  report.jobs.pop();
  validateReport(report);
  assert.equal(summarize(report).planned, 6);
  assert.deepEqual(summarize(report).missing, ["trial-recovery"]);
  assert.equal(filterJobs(report, "iterator", "FAILED_TESTS").length, 1);
  assert.equal(summarize(report).recorded, 5);
});

test("cancelled, blocked, and running trials are incomplete, not failed solutions", () => {
  for (const state of [
    "CANCELLED",
    "BLOCKED",
    "RUNNING",
    "FINALIZING",
    "CANCEL_REQUESTED",
    "QUEUED",
  ]) {
    const report = copy();
    Object.assign(report.jobs[0], { state, outcome: null });
    validateReport(report);
    assert.equal(summarize(report).complete, false);
    assert.equal(summarize(report).graded, 4);
    assert.equal(summarize(report).planned, 6);
  }
});

test("unknown costs or call counts remain unknown rather than zero", () => {
  const report = copy();
  Object.assign(report.jobs[0], {
    cost_usd: null,
    reserved_usd: null,
    provider_calls: null,
  });
  validateReport(report);
  assert.equal(summarize(report).actual, null);
  assert.equal(summarize(report).reserved, null);
  assert.equal(summarize(report).providerCalls, null);
});

test("a reported acceptance without attempts cannot complete a run or count as a valid grade", () => {
  const report = copy();
  report.jobs = [report.jobs[1]];
  report.plan_trial_ids = [report.jobs[0].trial_id];
  report.jobs[0].attempts = [];
  const stats = summarize(validateReport(report));
  assert.equal(stats.complete, false);
  assert.equal(stats.graded, 0);
  assert.equal(stats.accepted, 0);
  assert.deepEqual(stats.missingAttemptJobs, ["job-reference"]);
});

test("missing job records leave run costs and provider calls unrecorded", () => {
  for (const removeAll of [false, true]) {
    const report = copy();
    report.jobs[0].cost_usd = 0.25;
    report.jobs[0].reserved_usd = 0.5;
    report.jobs[0].provider_calls = 1;
    if (removeAll) report.jobs = [];
    else report.jobs.pop();
    const stats = summarize(validateReport(report));
    assert.equal(stats.actual, null);
    assert.equal(stats.reserved, null);
    assert.equal(stats.providerCalls, null);
    assert.equal(stats.complete, false);
    if (!removeAll) assert.equal(report.jobs[0].cost_usd, 0.25);
  }
});

test("a recorded queued trial can have known zero usage without any attempts", () => {
  const report = copy();
  report.jobs = [report.jobs[0]];
  report.plan_trial_ids = [report.jobs[0].trial_id];
  Object.assign(report.jobs[0], {
    state: "QUEUED",
    outcome: null,
    attempts: [],
    evidence: null,
  });
  const stats = summarize(validateReport(report));
  assert.equal(stats.complete, false);
  assert.equal(stats.actual, 0);
  assert.equal(stats.reserved, 0);
  assert.equal(stats.providerCalls, 0);
});

test("all scorable outcomes complete a plan even when some solutions fail", () => {
  const report = copy();
  report.jobs[4].outcome = "TIMED_OUT";
  assert.equal(summarize(validateReport(report)).complete, true);
  assert.equal(summarize(report).graded, 6);
});

test("empty plans have no grades and cannot make capability claims", () => {
  const report = copy();
  report.jobs = [];
  report.plan_trial_ids = [];
  const stats = summarize(validateReport(report));
  assert.equal(stats.complete, false);
  assert.equal(stats.graded, 0);
  assert.equal(stats.planned, 0);
});

test("rejects incompatible schemas, extra fields, duplicate results and unknown trials", () => {
  const edits = [
    (report) => {
      report.schema_version = 2;
    },
    (report) => {
      report.jobs[0].hidden_assertions = "private";
    },
    (report) => {
      report.jobs[0].evidence.secret = "private";
    },
    (report) => {
      report.jobs.push(structuredClone(report.jobs[0]));
    },
    (report) => {
      report.jobs[0].trial_id = "unplanned";
    },
    (report) => {
      report.plan_trial_ids.push(report.plan_trial_ids[0]);
    },
    (report) => {
      report.jobs[0].attempts.push(structuredClone(report.jobs[0].attempts[0]));
    },
    (report) => {
      report.jobs[0].state = "RUNNING";
    },
    (report) => {
      report.jobs[0].outcome = "UNKNOWN_OUTCOME";
    },
    (report) => {
      report.jobs[0].cost_usd = -1;
    },
    (report) => {
      report.jobs[0].provider_calls = 0.5;
    },
    (report) => {
      report.jobs[0].evidence.publication_generation = 0;
    },
  ];
  for (const edit of edits) {
    const report = copy();
    edit(report);
    assert.throws(() => validateReport(report));
  }
});
