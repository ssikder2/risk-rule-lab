// ui.js — turn data into HTML. No scoring logic lives here.
// All text shown comes from our own rules and sample data, so building
// HTML strings is safe here (no user-typed text is ever inserted).

window.RiskLab = window.RiskLab || {};

(function (RiskLab) {
  "use strict";

  const CATEGORY_LABELS = {
    grocery: "Grocery", fashion: "Fashion", home: "Home", electronics: "Electronics",
    travel: "Travel", gaming: "Gaming", gift_cards: "Gift cards",
  };

  function formatMoney(amount) {
    return "$" + amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function decisionPill(decision, score) {
    return `<span class="pill pill-${decision}">${decision} <span class="pill-score">${score}</span></span>`;
  }

  function labelTag(tx) {
    return tx.isFraud ? `<span class="tag tag-fraud">Fraud</span>` : `<span class="tag tag-good">Good</span>`;
  }

  function signalChips(breakdown) {
    if (breakdown.length === 0) return `<span class="muted">no signals</span>`;
    return breakdown.map((item) => `<span class="chip">${item.label} +${item.points}</span>`).join("");
  }

  // ---- Rule editor (built once; inputs are then edited in place) ----

  function renderRuleEditor(container, setup) {
    container.innerHTML = RiskLab.RULES.map((rule) => {
      const settings = setup.rules[rule.id];
      return `
        <div class="rule-row${settings.enabled ? "" : " is-off"}">
          <label class="rule-toggle">
            <input type="checkbox" data-rule-id="${rule.id}" data-field="enabled" ${settings.enabled ? "checked" : ""}>
            <span class="rule-text">
              <strong>${rule.label}</strong>
              <small>${rule.description} <span class="rule-hits" data-hits-for="${rule.id}"></span></small>
            </span>
          </label>
          <label class="rule-points">
            <input type="number" min="0" max="100" step="5" value="${settings.points}"
              data-rule-id="${rule.id}" data-field="points" aria-label="Points for ${rule.label}">
            <span>pts</span>
          </label>
        </div>`;
    }).join("");
  }

  function updateRuleHits(container, ruleHits, total) {
    container.querySelectorAll("[data-hits-for]").forEach((span) => {
      span.textContent = `Fires on ${ruleHits[span.dataset.hitsFor]} of ${total}.`;
    });
  }

  // ---- Replay results ----

  function metricCard(title, value, detail, tone) {
    return `
      <div class="metric metric-${tone}">
        <div class="metric-title">${title}</div>
        <div class="metric-value">${value}</div>
        <div class="metric-detail">${detail}</div>
      </div>`;
  }

  function renderMetrics(container, m) {
    const pct = RiskLab.percent;
    container.innerHTML = [
      metricCard("Fraud caught", `${m.fraudDeclined} / ${m.fraudTotal}`,
        `${pct(m.fraudDeclined, m.fraudTotal)}% of fraud declined automatically`, "good"),
      metricCard("Fraud sent to review", m.fraudReviewed,
        `${pct(m.fraudReviewed, m.fraudTotal)}% of fraud waits for an analyst`, "neutral"),
      metricCard("Fraud missed", m.fraudApproved,
        `${pct(m.fraudApproved, m.fraudTotal)}% approved · ${formatMoney(m.missedFraudAmount)} lost`, "bad"),
      metricCard("Good customers declined", `${m.goodDeclined} / ${m.goodTotal}`,
        `${pct(m.goodDeclined, m.goodTotal)}% · ${formatMoney(m.blockedGoodAmount)} in sales blocked`, "bad"),
      metricCard("Manual review queue", m.reviewTotal,
        `${pct(m.reviewTotal, m.total)}% of orders · ${m.goodReviewed} good, ${m.fraudReviewed} fraud`, "neutral"),
      metricCard("Approved automatically", m.approveTotal,
        `${pct(m.approveTotal, m.total)}% of all ${m.total} orders`, "neutral"),
    ].join("");
  }

  // One stacked bar: how a group (fraud or good) was split across the three decisions.
  function outcomeBar(label, declined, reviewed, approved) {
    const total = declined + reviewed + approved;
    const parts = [["decline", declined], ["review", reviewed], ["approve", approved]];
    const segments = parts
      .filter((part) => part[1] > 0)
      .map((part) => `<span class="bar-seg seg-${part[0]}" style="width:${RiskLab.percent(part[1], total)}%"
        title="${part[0]}: ${part[1]}"></span>`)
      .join("");
    return `
      <div class="bar-row">
        <div class="bar-label">${label}</div>
        <div class="bar">${segments}</div>
        <div class="bar-legend">${declined} declined · ${reviewed} review · ${approved} approved</div>
      </div>`;
  }

  function renderOutcomeBars(container, m) {
    container.innerHTML =
      outcomeBar(`Actual fraud (${m.fraudTotal})`, m.fraudDeclined, m.fraudReviewed, m.fraudApproved) +
      outcomeBar(`Good customers (${m.goodTotal})`, m.goodDeclined, m.goodReviewed, m.goodApproved);
  }

  function renderTransactions(tbody, results) {
    if (results.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty">No transactions match this filter.</td></tr>`;
      return;
    }
    tbody.innerHTML = results.map((r) => `
      <tr>
        <td class="mono">${r.tx.id}</td>
        <td class="num">${formatMoney(r.tx.amount)}<small>usual ${formatMoney(r.tx.usualAmount)}</small></td>
        <td>${CATEGORY_LABELS[r.tx.category]}</td>
        <td class="mono">${r.tx.cardCountry} → ${r.tx.shipCountry}</td>
        <td class="chips">${signalChips(r.breakdown)}</td>
        <td>${decisionPill(r.decision, r.score)}</td>
        <td>${labelTag(r.tx)}</td>
      </tr>`).join("");
  }

  // ---- Compare versions ----

  const COMPARE_ROWS = [
    { label: "Fraud caught (declined)", key: "fraudDeclined", higherIsBetter: true },
    { label: "Fraud sent to review", key: "fraudReviewed", higherIsBetter: null },
    { label: "Fraud missed (approved)", key: "fraudApproved", higherIsBetter: false },
    { label: "Good customers declined", key: "goodDeclined", higherIsBetter: false },
    { label: "Manual review queue", key: "reviewTotal", higherIsBetter: null },
    { label: "Fraud dollars missed", key: "missedFraudAmount", higherIsBetter: false, money: true },
    { label: "Good sales blocked", key: "blockedGoodAmount", higherIsBetter: false, money: true },
  ];

  function changeCell(diff, row) {
    if (diff === 0) return `<td class="num muted">same</td>`;
    let tone = "neutral";
    if (row.higherIsBetter !== null) tone = (diff > 0) === row.higherIsBetter ? "better" : "worse";
    const sign = diff > 0 ? "+" : "−";
    const size = row.money ? formatMoney(Math.abs(diff)) : Math.abs(diff);
    return `<td class="num change-${tone}">${sign}${size}</td>`;
  }

  function metricsTable(metricsA, metricsB) {
    const rows = COMPARE_ROWS.map((row) => {
      const a = metricsA[row.key];
      const b = metricsB[row.key];
      const show = (value) => (row.money ? formatMoney(value) : value);
      return `<tr><td>${row.label}</td><td class="num">${show(a)}</td><td class="num">${show(b)}</td>${changeCell(Math.round((b - a) * 100) / 100, row)}</tr>`;
    }).join("");
    return `<table class="compare-table"><thead><tr><th>Result</th><th class="num">A</th><th class="num">B</th><th class="num">B vs A</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  function settingsTable(setupA, setupB) {
    const show = (settings) => (settings.enabled ? `${settings.points} pts` : `<span class="muted">off</span>`);
    const ruleRows = RiskLab.RULES.map((rule) => {
      const a = setupA.rules[rule.id];
      const b = setupB.rules[rule.id];
      const differs = a.enabled !== b.enabled || (a.enabled && a.points !== b.points);
      return `<tr class="${differs ? "differs" : ""}"><td>${rule.shortLabel}</td><td class="num">${show(a)}</td><td class="num">${show(b)}</td></tr>`;
    }).join("");
    const cutoffRow = (label, key) =>
      `<tr class="${setupA[key] !== setupB[key] ? "differs" : ""}"><td>${label}</td><td class="num">${setupA[key]}</td><td class="num">${setupB[key]}</td></tr>`;
    return `<table class="compare-table"><thead><tr><th>Setting</th><th class="num">A</th><th class="num">B</th></tr></thead>
      <tbody>${ruleRows}${cutoffRow("Review at", "reviewAt")}${cutoffRow("Decline at", "declineAt")}</tbody></table>`;
  }

  function changedItem(change) {
    const tx = change.tx;
    return `
      <li class="change-item">
        <div class="change-head">
          <strong class="mono">${tx.id}</strong>
          <span>${formatMoney(tx.amount)} · ${CATEGORY_LABELS[tx.category]}</span>
          ${labelTag(tx)}
          <span class="change-flow">${decisionPill(change.a.decision, change.a.score)} → ${decisionPill(change.b.decision, change.b.score)}</span>
          <span class="effect effect-${change.effect}">${change.effect === "better" ? "Better" : "Worse"}</span>
        </div>
        <p class="change-why"><strong>Why:</strong> ${change.reasons.join("; ")}</p>
        <div class="breakdowns">
          <div><span class="muted">A:</span> ${signalChips(change.a.breakdown)}</div>
          <div><span class="muted">B:</span> ${signalChips(change.b.breakdown)}</div>
        </div>
      </li>`;
  }

  function renderComparison(container, comparison, setupA, setupB) {
    const better = comparison.changed.filter((c) => c.effect === "better").length;
    const worse = comparison.changed.length - better;
    const list = comparison.changed.length === 0
      ? `<p class="muted">No transaction changed outcome between A and B.</p>`
      : `<ul class="change-list">${comparison.changed.map(changedItem).join("")}</ul>`;

    container.innerHTML = `
      <div class="compare-grid">
        <div><h3>Results</h3>${metricsTable(comparison.replayA.metrics, comparison.replayB.metrics)}</div>
        <div><h3>Settings</h3>${settingsTable(setupA, setupB)}</div>
      </div>
      <h3>${comparison.changed.length} transactions changed outcome
        <span class="muted">(${better} better, ${worse} worse)</span></h3>
      <p class="hint">Better means fraud got a stricter outcome or a good customer got a lighter one.</p>
      ${list}`;
  }

  RiskLab.ui = {
    renderRuleEditor: renderRuleEditor,
    updateRuleHits: updateRuleHits,
    renderMetrics: renderMetrics,
    renderOutcomeBars: renderOutcomeBars,
    renderTransactions: renderTransactions,
    renderComparison: renderComparison,
  };
})(window.RiskLab);
