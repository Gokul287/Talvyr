export const SCORABLE = [
  "ACCEPTED",
  "FAILED_TESTS",
  "POLICY_REJECTED",
  "RESOURCE_EXHAUSTED",
  "TIMED_OUT",
];
const OUTCOMES = [...SCORABLE, "INFRA_ERROR", "PROVIDER_ERROR", "GRADER_ERROR"];
const STATES = [
  "QUEUED",
  "RUNNING",
  "FINALIZING",
  "COMPLETED",
  "CANCEL_REQUESTED",
  "CANCELLED",
  "BLOCKED",
];
const fail = (message) => {
  throw new Error(message);
};
function keys(value, expected, name) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    fail(`${name} must be an object.`);
  if (
    Object.keys(value).some((key) => !expected.includes(key)) ||
    expected.some((key) => !Object.hasOwn(value, key))
  ) {
    fail(
      `${name} has missing or unsupported fields. Import only the public dashboard snapshot.`,
    );
  }
}
function text(value, name, max = 1000) {
  if (typeof value !== "string" || !value.trim() || value.length > max)
    fail(`${name} must be nonempty text (max ${max} characters).`);
}
function choice(value, choices, name) {
  if (!choices.includes(value))
    fail(`Unsupported ${name}: ${String(value).slice(0, 80)}`);
}
function count(value, name) {
  if (!Number.isSafeInteger(value) || value < 0)
    fail(`${name} must be a nonnegative integer.`);
}
function unique(values, name) {
  if (new Set(values).size !== values.length) fail(`Duplicate ${name}.`);
}

// An intentionally small public projection, not a raw evidence-bundle parser.
export function validateReport(report) {
  keys(
    report,
    ["schema_version", "run_id", "task_id", "mode", "plan_trial_ids", "jobs"],
    "Report",
  );
  if (report.schema_version !== 1)
    fail("Unsupported report schema version. Expected 1.");
  text(report.run_id, "Run ID", 160);
  text(report.task_id, "Task ID", 160);
  choice(report.mode, ["SCRIPTED", "MODEL"], "mode");
  if (
    !Array.isArray(report.plan_trial_ids) ||
    report.plan_trial_ids.length > 2000
  )
    fail("Plan must contain at most 2000 trial IDs.");
  report.plan_trial_ids.forEach((id) => text(id, "Trial ID", 160));
  unique(report.plan_trial_ids, "planned trial ID");
  if (!Array.isArray(report.jobs) || report.jobs.length > 2000)
    fail("Jobs must be an array with at most 2000 entries.");
  for (const job of report.jobs) {
    keys(
      job,
      [
        "id",
        "trial_id",
        "case_name",
        "state",
        "outcome",
        "reason",
        "attempts",
        "evidence",
        "cost_usd",
        "reserved_usd",
        "provider_calls",
      ],
      "Job",
    );
    text(job.id, "Job ID", 160);
    text(job.case_name, "Case", 160);
    text(job.reason, "Public reason");
    if (!report.plan_trial_ids.includes(job.trial_id))
      fail("Job names a trial outside the frozen plan.");
    choice(job.state, STATES, "job state");
    if (job.state === "COMPLETED")
      choice(job.outcome, OUTCOMES, "completed outcome");
    else if (job.outcome !== null)
      fail("Only completed jobs may carry a graded outcome.");
    for (const field of ["cost_usd", "reserved_usd"]) {
      if (
        job[field] !== null &&
        (typeof job[field] !== "number" ||
          !Number.isFinite(job[field]) ||
          job[field] < 0)
      )
        fail(`Invalid ${field}.`);
    }
    if (job.provider_calls !== null)
      count(job.provider_calls, "Provider calls");
    if (!Array.isArray(job.attempts) || job.attempts.length > 100)
      fail("Invalid attempt list.");
    for (const attempt of job.attempts) {
      keys(attempt, ["id", "generation", "state", "cleanup"], "Attempt");
      text(attempt.id, "Attempt ID", 160);
      count(attempt.generation, "Generation");
      if (attempt.generation === 0) fail("Generation starts at 1.");
      choice(
        attempt.state,
        ["RUNNING", "FINISHED", "ABANDONED", "SUPERSEDED", "CANCELLED"],
        "attempt state",
      );
      choice(
        attempt.cleanup,
        ["COMPLETE", "PENDING", "FAILED", "UNKNOWN"],
        "cleanup state",
      );
    }
    unique(
      job.attempts.map((a) => a.id),
      "attempt ID",
    );
    unique(
      job.attempts.map((a) => a.generation),
      "attempt generation",
    );
    if (job.evidence !== null) {
      keys(
        job.evidence,
        [
          "fixture_version",
          "submission_digest",
          "grader_digest",
          "runner_digest",
          "publication_generation",
        ],
        "Evidence",
      );
      for (const field of [
        "fixture_version",
        "submission_digest",
        "grader_digest",
        "runner_digest",
      ])
        text(job.evidence[field], field, 256);
      count(job.evidence.publication_generation, "Publication generation");
      if (job.evidence.publication_generation === 0)
        fail("Publication generation starts at 1.");
    }
  }
  unique(
    report.jobs.map((j) => j.id),
    "job ID",
  );
  unique(
    report.jobs.map((j) => j.trial_id),
    "trial result",
  );
  return report;
}

export function summarize(report) {
  const jobs = report.jobs;
  const gradedJobs = jobs.filter(
    (job) => SCORABLE.includes(job.outcome) && job.attempts.length > 0,
  );
  const accepted = gradedJobs.filter((j) => j.outcome === "ACCEPTED").length;
  const graded = gradedJobs.length;
  const missing = report.plan_trial_ids.filter(
    (id) => !jobs.some((j) => j.trial_id === id),
  );
  const sum = (field) =>
    missing.length > 0 || jobs.some((j) => j[field] === null)
      ? null
      : jobs.reduce((n, j) => n + j[field], 0);
  return {
    planned: report.plan_trial_ids.length,
    recorded: jobs.length,
    missing,
    missingAttemptJobs: jobs
      .filter((job) => job.state === "COMPLETED" && job.attempts.length === 0)
      .map((job) => job.id),
    accepted,
    graded,
    complete:
      report.plan_trial_ids.length > 0 &&
      missing.length === 0 &&
      graded === report.plan_trial_ids.length,
    attempts: jobs.reduce((n, j) => n + j.attempts.length, 0),
    abandoned: jobs
      .flatMap((j) => j.attempts)
      .filter((a) => a.state === "ABANDONED").length,
    cleanupFailures: jobs
      .flatMap((j) => j.attempts)
      .filter((a) => a.cleanup === "FAILED").length,
    unscorable: jobs.filter((j) =>
      ["INFRA_ERROR", "PROVIDER_ERROR", "GRADER_ERROR"].includes(j.outcome),
    ).length,
    actual: sum("cost_usd"),
    reserved: sum("reserved_usd"),
    providerCalls: sum("provider_calls"),
    outcomes: jobs.reduce((counts, job) => {
      const key = job.outcome ?? job.state;
      counts[key] = (counts[key] ?? 0) + 1;
      return counts;
    }, {}),
  };
}
export function filterJobs(report, query, status) {
  const needle = query.trim().toLowerCase();
  return report.jobs.filter(
    (job) =>
      (status === "ALL" || job.outcome === status || job.state === status) &&
      [job.id, job.trial_id, job.case_name, job.reason].some((value) =>
        value.toLowerCase().includes(needle),
      ),
  );
}
