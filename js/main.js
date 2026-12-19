// main.js — app state and event wiring. Every edit re-runs the replay.

window.RiskLab = window.RiskLab || {};

(function (RiskLab) {
  "use strict";

  const transactions = window.SAMPLE_TRANSACTIONS;

  // Table filters: each keeps the scored results that match.
  const FILTERS = [
    { id: "all", label: "All transactions", keep: () => true },
    { id: "fraud-missed", label: "Fraud missed (approved)", keep: (r) => r.tx.isFraud && r.decision === "approve" },
    { id: "fraud-caught", label: "Fraud caught (declined)", keep: (r) => r.tx.isFraud && r.decision === "decline" },
    { id: "good-declined", label: "Good customers declined", keep: (r) => !r.tx.isFraud && r.decision === "decline" },
    { id: "review", label: "Manual review queue", keep: (r) => r.decision === "review" },
    { id: "fraud-all", label: "All actual fraud", keep: (r) => r.tx.isFraud },
  ];

  // A stricter example used as version B on first load, so the comparison shows something right away.
  function createStricterExample() {
    const setup = RiskLab.createDefaultSetup();
    setup.rules.newAccount.points = 25;
    setup.declineAt = 60;
    return setup;
  }

  const state = {
    setup: RiskLab.createDefaultSetup(),
    versionA: RiskLab.createDefaultSetup(),
    versionB: createStricterExample(),
    filterId: "all",
    lastReplay: null,
  };

  const el = {
    ruleList: document.getElementById("rule-list"),
    reviewAt: document.getElementById("review-at"),
    declineAt: document.getElementById("decline-at"),
    cutoffNote: document.getElementById("cutoff-note"),
    metrics: document.getElementById("metrics"),
    outcomeBars: document.getElementById("outcome-bars"),
    filter: document.getElementById("filter"),
    tableBody: document.getElementById("table-body"),
    tableCount: document.getElementById("table-count"),
    comparison: document.getElementById("comparison"),
    savedStatus: document.getElementById("saved-status"),
  };

  // Read a whole number from an input, kept inside [min, max]. Empty or invalid counts as min.
  function readNumber(input, min, max) {
    const value = parseInt(input.value, 10);
    if (Number.isNaN(value)) return min;
    return Math.min(max, Math.max(min, value));
  }

  function renderCutoffNote() {
    const { reviewAt, declineAt } = state.setup;
    if (declineAt <= reviewAt) {
      el.cutoffNote.className = "cutoff-note warning";
      el.cutoffNote.textContent = "Decline cutoff is not above the review cutoff, so nothing goes to review.";
      return;
    }
    el.cutoffNote.className = "cutoff-note";
    el.cutoffNote.innerHTML =
      `<span class="pill pill-approve">approve</span> 0–${reviewAt - 1} ` +
      `<span class="pill pill-review">review</span> ${reviewAt}–${declineAt - 1} ` +
      `<span class="pill pill-decline">decline</span> ${declineAt}+`;
  }

  function renderTable() {
    const filter = FILTERS.find((f) => f.id === state.filterId);
    const rows = state.lastReplay.results.filter(filter.keep);
    RiskLab.ui.renderTransactions(el.tableBody, rows);
    el.tableCount.textContent = `Showing ${rows.length} of ${transactions.length}`;
  }

  function runReplay() {
    state.lastReplay = RiskLab.replayBatch(transactions, state.setup);
    const metrics = state.lastReplay.metrics;
    RiskLab.ui.renderMetrics(el.metrics, metrics);
    RiskLab.ui.renderOutcomeBars(el.outcomeBars, metrics);
    RiskLab.ui.updateRuleHits(el.ruleList, metrics.ruleHits, metrics.total);
    renderCutoffNote();
    renderTable();
  }

  function renderComparison() {
    const comparison = RiskLab.compareSetups(transactions, state.versionA, state.versionB);
    RiskLab.ui.renderComparison(el.comparison, comparison, state.versionA, state.versionB);
  }

  function loadSetupIntoEditor() {
    RiskLab.ui.renderRuleEditor(el.ruleList, state.setup);
    el.reviewAt.value = state.setup.reviewAt;
    el.declineAt.value = state.setup.declineAt;
    runReplay();
  }

  // ---- Events ----

  // One listener for all rule inputs (checkboxes and point boxes).
  el.ruleList.addEventListener("input", (event) => {
    const input = event.target;
    const settings = state.setup.rules[input.dataset.ruleId];
    if (!settings) return;
    if (input.dataset.field === "enabled") {
      settings.enabled = input.checked;
      input.closest(".rule-row").classList.toggle("is-off", !input.checked);
    } else {
      settings.points = readNumber(input, 0, 100);
    }
    runReplay();
  });

  el.reviewAt.addEventListener("input", () => {
    state.setup.reviewAt = readNumber(el.reviewAt, 0, 300);
    runReplay();
  });

  el.declineAt.addEventListener("input", () => {
    state.setup.declineAt = readNumber(el.declineAt, 0, 300);
    runReplay();
  });

  el.filter.addEventListener("change", () => {
    state.filterId = el.filter.value;
    renderTable();
  });

  document.getElementById("reset-button").addEventListener("click", () => {
    state.setup = RiskLab.createDefaultSetup();
    loadSetupIntoEditor();
  });

  function saveVersion(slot) {
    state[slot === "A" ? "versionA" : "versionB"] = RiskLab.copySetup(state.setup);
    el.savedStatus.textContent = `Saved the current rules as version ${slot}.`;
    renderComparison();
  }

  function loadVersion(slot) {
    state.setup = RiskLab.copySetup(slot === "A" ? state.versionA : state.versionB);
    el.savedStatus.textContent = `Loaded version ${slot} into the editor.`;
    loadSetupIntoEditor();
  }

  document.getElementById("save-a").addEventListener("click", () => saveVersion("A"));
  document.getElementById("save-b").addEventListener("click", () => saveVersion("B"));
  document.getElementById("load-a").addEventListener("click", () => loadVersion("A"));
  document.getElementById("load-b").addEventListener("click", () => loadVersion("B"));

  // ---- Start ----

  el.filter.innerHTML = FILTERS.map((f) => `<option value="${f.id}">${f.label}</option>`).join("");
  loadSetupIntoEditor();
  renderComparison();
})(window.RiskLab);
