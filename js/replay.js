// replay.js — run a whole labeled batch through a setup and count the outcomes.
//
// Because every transaction carries an "isFraud" label, we can compare each
// decision with what really happened:
//
//                 decline         review            approve
//   fraud    →    caught          sent to analyst   missed (money lost)
//   good     →    false decline   sent to analyst   correct

window.RiskLab = window.RiskLab || {};

(function (RiskLab) {
  "use strict";

  // Percentage rounded to one decimal place. Returns 0 when there is nothing to divide by.
  function percent(part, whole) {
    if (whole === 0) return 0;
    return Math.round((part / whole) * 1000) / 10;
  }

  function emptyMetrics() {
    return {
      total: 0,
      fraudTotal: 0, fraudDeclined: 0, fraudReviewed: 0, fraudApproved: 0,
      goodTotal: 0, goodDeclined: 0, goodReviewed: 0, goodApproved: 0,
      missedFraudAmount: 0, blockedGoodAmount: 0,
      ruleHits: {},
    };
  }

  // Count every outcome; also count how often each rule fired.
  function summarize(results) {
    const m = emptyMetrics();
    RiskLab.RULES.forEach((rule) => { m.ruleHits[rule.id] = 0; });

    results.forEach((result) => {
      const tx = result.tx;
      m.total += 1;
      result.breakdown.forEach((item) => { m.ruleHits[item.ruleId] += 1; });

      if (tx.isFraud) {
        m.fraudTotal += 1;
        if (result.decision === "decline") m.fraudDeclined += 1;
        if (result.decision === "review") m.fraudReviewed += 1;
        if (result.decision === "approve") {
          m.fraudApproved += 1;
          m.missedFraudAmount += tx.amount;
        }
      } else {
        m.goodTotal += 1;
        if (result.decision === "review") m.goodReviewed += 1;
        if (result.decision === "approve") m.goodApproved += 1;
        if (result.decision === "decline") {
          m.goodDeclined += 1;
          m.blockedGoodAmount += tx.amount;
        }
      }
    });

    m.reviewTotal = m.fraudReviewed + m.goodReviewed;
    m.approveTotal = m.fraudApproved + m.goodApproved;
    m.declineTotal = m.fraudDeclined + m.goodDeclined;
    return m;
  }

  function replayBatch(transactions, setup) {
    const results = transactions.map((tx) => RiskLab.scoreTransaction(tx, setup));
    return { results: results, metrics: summarize(results) };
  }

  RiskLab.percent = percent;
  RiskLab.replayBatch = replayBatch;
})(window.RiskLab);
