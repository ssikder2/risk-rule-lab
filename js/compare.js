// compare.js — replay the batch under two saved setups and explain the differences.

window.RiskLab = window.RiskLab || {};

(function (RiskLab) {
  "use strict";

  // Higher rank = stricter outcome.
  const DECISION_RANK = { approve: 0, review: 1, decline: 2 };

  // Points a rule added in one scored result (0 if it did not fire or was off).
  function pointsFrom(result, ruleId) {
    const item = result.breakdown.find((entry) => entry.ruleId === ruleId);
    return item ? item.points : 0;
  }

  // List, in plain words, what moved this transaction's outcome.
  function explainChange(resultA, resultB, setupA, setupB) {
    const reasons = [];
    RiskLab.RULES.forEach((rule) => {
      const before = pointsFrom(resultA, rule.id);
      const after = pointsFrom(resultB, rule.id);
      if (before !== after) reasons.push(`${rule.shortLabel}: ${before} → ${after} pts`);
    });
    if (setupA.reviewAt !== setupB.reviewAt) {
      reasons.push(`Review cutoff: ${setupA.reviewAt} → ${setupB.reviewAt}`);
    }
    if (setupA.declineAt !== setupB.declineAt) {
      reasons.push(`Decline cutoff: ${setupA.declineAt} → ${setupB.declineAt}`);
    }
    return reasons;
  }

  // "better" = fraud got a stricter outcome, or a good customer got a lighter one.
  function judgeChange(tx, resultA, resultB) {
    const stricter = DECISION_RANK[resultB.decision] > DECISION_RANK[resultA.decision];
    if (tx.isFraud) return stricter ? "better" : "worse";
    return stricter ? "worse" : "better";
  }

  function compareSetups(transactions, setupA, setupB) {
    const replayA = RiskLab.replayBatch(transactions, setupA);
    const replayB = RiskLab.replayBatch(transactions, setupB);
    const changed = [];

    replayA.results.forEach((resultA, index) => {
      const resultB = replayB.results[index];
      if (resultA.decision === resultB.decision) return;
      changed.push({
        tx: resultA.tx,
        a: resultA,
        b: resultB,
        reasons: explainChange(resultA, resultB, setupA, setupB),
        effect: judgeChange(resultA.tx, resultA, resultB),
      });
    });

    return { replayA: replayA, replayB: replayB, changed: changed };
  }

  RiskLab.compareSetups = compareSetups;
})(window.RiskLab);
