import { validateReport, summarize, filterJobs } from "./report.mjs";

const $ = (id) => document.getElementById(id);
let report;
let example = true;
const money = (value) =>
  value === null
    ? "Not recorded"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 4,
      }).format(value);
const percent = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : "—");
const label = (value) => value.replaceAll("_", " ").toLowerCase();
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function badge(value) {
  return el(
    "span",
    label(value),
    `badge ${value === "ACCEPTED" ? "green" : ["FAILED_TESTS", "GRADER_ERROR", "FAILED", "INFRA_ERROR", "PROVIDER_ERROR", "POLICY_REJECTED", "RESOURCE_EXHAUSTED", "TIMED_OUT"].includes(value) ? "amber" : "neutral"}`,
  );
}
function metric(title, value, description) {
  const card = el("div", undefined, "metric");
  card.append(
    el("p", title, "metric-label"),
    el("strong", value, "metric-value"),
    el("p", description, "muted"),
  );
  return card;
}
function render() {
  const stats = summarize(report);
  $("breadcrumb").textContent = report.run_id;
  $("run-name").textContent = report.run_id;
  $("run-meta").textContent =
    `${report.task_id}  /  ${label(report.mode)}  /  ${stats.planned} planned trials`;
  $("source").textContent = example
    ? "EXAMPLE DATA · Expected scripted-slice outcomes from the plan. These are illustrative, not observed Talvyr execution results."
    : "IMPORTED SNAPSHOT · Displayed as supplied. Authenticity, redaction, and runtime enforcement have not been verified by this dashboard.";
  $("completeness").textContent = stats.complete
    ? "Complete · valid grades"
    : "Incomplete · capability claims";
  $("completeness").className = `badge ${stats.complete ? "green" : "amber"}`;
  $("metrics").replaceChildren(
    metric(
      "Plan coverage",
      `${stats.recorded} / ${stats.planned}`,
      `${stats.missing.length} missing trial${stats.missing.length === 1 ? "" : "s"} · all states counted`,
    ),
    metric(
      "Valid-grade success",
      percent(stats.accepted, stats.graded),
      `${stats.accepted} accepted / ${stats.graded} scorable trials`,
    ),
    metric(
      "End-to-end completion",
      percent(stats.accepted, stats.planned),
      `${stats.accepted} accepted / ${stats.planned} planned trials`,
    ),
    metric(
      "Execution attempts",
      String(stats.attempts),
      `${stats.abandoned} abandoned · history retained`,
    ),
  );
  const distribution = $("distribution");
  distribution.replaceChildren();
  for (const [outcome, count] of [
    ...Object.entries(stats.outcomes),
    ...(stats.missing.length ? [["MISSING", stats.missing.length]] : []),
  ]) {
    const row = el("div", undefined, "distribution-row");
    const meter = el("progress");
    meter.max = Math.max(1, stats.planned);
    meter.value = count;
    meter.setAttribute(
      "aria-label",
      `${label(outcome)}: ${count} of ${stats.planned}`,
    );
    row.append(badge(outcome), meter, el("strong", String(count)));
    distribution.append(row);
  }
  if (!stats.planned)
    distribution.append(el("p", "No trials registered in this plan.", "empty"));
  $("review-heading").textContent = stats.complete
    ? "All planned trials have valid grades."
    : "Read the gaps before the score.";
  const notes = [
    stats.unscorable
      ? `${stats.unscorable} infrastructure, provider, or grader error(s) excluded from valid-grade success.`
      : "No recorded infrastructure, provider, or grader errors.",
    stats.missing.length
      ? `${stats.missing.length} planned trial(s) have no recorded job.`
      : "Every planned trial has a job record.",
    stats.abandoned
      ? `${stats.abandoned} abandoned attempt(s) remain visible. Final outcomes do not prove stale publication was refused; inspect the execution receipt separately.`
      : "No abandoned attempts recorded.",
  ];
  if (stats.missingAttemptJobs.length)
    notes.push(
      `Completed jobs with no recorded attempts: ${stats.missingAttemptJobs.join(", ")}. These outcomes are displayed as reported but excluded from valid grades and accepted totals.`,
    );
  if (stats.missing.length)
    notes.push(
      "Cost and provider-call totals are not recorded while planned trials have no job record. Missing records do not establish whether execution started.",
    );
  if (!stats.complete)
    notes.push(
      "This snapshot is incomplete for comparative capability claims. Nonterminal, blocked, cancelled, unscorable, and completed trials without attempts remain in the plan denominator.",
    );
  $("review-notes").replaceChildren(...notes.map((note) => el("p", note)));
  const previous = $("status").value;
  const options = [
    "ALL",
    ...new Set(
      report.jobs.flatMap((j) => [j.state, ...(j.outcome ? [j.outcome] : [])]),
    ),
  ];
  $("status").replaceChildren(
    ...options.map((value) => {
      const option = el(
        "option",
        value === "ALL" ? "All outcomes and states" : label(value),
      );
      option.value = value;
      return option;
    }),
  );
  if (options.includes(previous)) $("status").value = previous;
  $("job-count").textContent = String(stats.recorded);
  $("missing-trials").hidden = !stats.missing.length;
  $("missing-trials").textContent =
    `No job recorded for planned trials: ${stats.missing.join(", ")}`;
  const values = [
    ["Actual cost", money(stats.actual)],
    ["Reserved cost", money(stats.reserved)],
    ["Provider calls", stats.providerCalls ?? "Not recorded"],
    ["Cleanup failures", stats.cleanupFailures],
  ];
  $("accounting-values").replaceChildren(
    ...values.map(([name, value]) => {
      const item = el("div");
      item.append(el("dt", name), el("dd", String(value)));
      return item;
    }),
  );
  renderJobs();
}
function renderJobs() {
  const jobs = filterJobs(report, $("search").value, $("status").value);
  $("visible-count").textContent =
    `${jobs.length} of ${report.jobs.length} jobs`;
  $("no-results").hidden = jobs.length !== 0;
  $("job-rows").replaceChildren(
    ...jobs.map((job) => {
      const row = el("tr");
      const name = el("td");
      const button = el("button", job.case_name, "job-link");
      button.addEventListener("click", () => inspect(job));
      name.append(button, el("small", job.id, "job-id"));
      const state = el("td");
      state.append(badge(job.state));
      const outcome = el("td");
      outcome.append(
        job.outcome
          ? badge(job.outcome)
          : el(
              "span",
              job.state === "QUEUED" && job.attempts.length === 0
                ? "Not started yet"
                : "Not graded",
              "muted",
            ),
      );
      row.append(
        name,
        state,
        outcome,
        el("td", String(job.attempts.length), "attempt-number"),
        el("td", job.reason, "reason"),
      );
      return row;
    }),
  );
}
function inspect(job) {
  const detail = $("detail");
  const title = el("h2", job.case_name);
  title.id = "detail-title";
  detail.replaceChildren(
    title,
    el("p", `${job.id} / ${job.trial_id}`, "muted"),
    badge(job.outcome ?? job.state),
    el("p", job.reason, "detail-reason"),
    el("h3", "Attempt history"),
  );
  if (!job.attempts.length)
    detail.append(
      el(
        "p",
        job.state === "QUEUED"
          ? "Not started yet: queued with no execution attempts recorded."
          : job.state === "COMPLETED"
            ? "No execution attempts recorded. This reported outcome is excluded from valid grades and accepted totals; the run is incomplete."
            : "No execution attempts recorded.",
        "muted",
      ),
    );
  for (const attempt of [...job.attempts].sort(
    (a, b) => a.generation - b.generation,
  )) {
    const item = el("div", undefined, "attempt");
    item.append(
      el("strong", `Generation ${attempt.generation}`),
      badge(attempt.state),
      el("p", attempt.id, "mono"),
      el("p", `Cleanup: ${label(attempt.cleanup)}`, "muted"),
    );
    detail.append(item);
  }
  detail.append(el("h3", "Public provenance"));
  if (job.evidence) {
    const list = el("dl", undefined, "provenance");
    for (const [key, value] of Object.entries(job.evidence))
      list.append(el("dt", label(key)), el("dd", String(value), "mono"));
    detail.append(
      list,
      el(
        "p",
        "Identifiers are supplied metadata. This view does not validate evidence contents, lease fencing, or grader access.",
        "muted",
      ),
    );
  } else
    detail.append(
      el(
        "p",
        "No public provenance recorded. An outcome alone is insufficient evidence.",
        "muted",
      ),
    );
  detail.append(
    el("h3", "Cost accounting"),
    el(
      "p",
      `Actual: ${money(job.cost_usd)} · Reserved: ${money(job.reserved_usd)} · Provider calls: ${job.provider_calls ?? "not recorded"}`,
    ),
  );
  $("inspector").showModal();
}
function showError(error) {
  $("error").textContent = error.message;
  $("error").hidden = false;
}
async function loadExample() {
  try {
    const response = await fetch("./example.json");
    if (!response.ok)
      throw new Error(
        "Could not load example. Start the local preview with npm run dashboard.",
      );
    report = validateReport(await response.json());
    example = true;
    $("error").hidden = true;
    render();
  } catch (error) {
    if (!report)
      $("source").textContent =
        "No report loaded. Import a public snapshot or retry Load example.";
    showError(error);
  }
}
$("import").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size > 5 * 1024 * 1024)
      throw new Error("Report exceeds the 5 MiB import limit.");
    const next = validateReport(JSON.parse(await file.text()));
    report = next;
    example = false;
    $("error").hidden = true;
    $("search").value = "";
    render();
  } catch (error) {
    showError(error);
  } finally {
    event.target.value = "";
  }
});
$("import-report").addEventListener("click", () => $("import").click());
function updateNavigation() {
  const target = location.hash || "#overview";
  for (const link of document.querySelectorAll(".nav-item")) {
    const active = link.getAttribute("href") === target;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}
window.addEventListener("hashchange", updateNavigation);
updateNavigation();
$("search").addEventListener("input", () => report && renderJobs());
$("status").addEventListener("change", () => report && renderJobs());
$("load-example").addEventListener("click", loadExample);
$("close-detail").addEventListener("click", () => $("inspector").close());
$("export").addEventListener("click", () => {
  if (!report) return;
  const blob = new Blob(
    [JSON.stringify(validateReport(report), null, 2) + "\n"],
    { type: "application/json" },
  );
  const url = URL.createObjectURL(blob);
  const link = el("a");
  link.href = url;
  link.download = example
    ? "talvyr-example-not-execution-evidence.json"
    : "talvyr-public-snapshot.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
loadExample();
