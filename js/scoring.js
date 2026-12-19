// scoring.js — score one transaction against one setup.
//
//   transaction ──► each enabled rule ──► matched? add its points ──► total
//   total ──► below reviewAt: approve | below declineAt: review | else: decline

window.RiskLab = window.RiskLab || {};

(function (RiskLab) {
  "use strict";

  // Turn a total score into a decision using the setup's two cutoffs.
  // Decline is checked first, so if the cutoffs are crossed the review band is simply empty.
  function decide(score, setup) {
    if (score >= setup.declineAt) return "decline";
    if (score >= setup.reviewAt) return "review";
    return "approve";
  }

  // Returns the total, the decision, and a breakdown of which rules added points.
  function scoreTransaction(tx, setup) {
    const breakdown = [];
    let score = 0;

    RiskLab.RULES.forEach((rule) => {
      const settings = setup.rules[rule.id];
      if (!settings.enabled) return;
      if (!rule.matches(tx)) return;

      breakdown.push({ ruleId: rule.id, label: rule.shortLabel, points: settings.points });
      score += settings.points;
    });

    return { tx: tx, score: score, decision: decide(score, setup), breakdown: breakdown };
  }

  RiskLab.decide = decide;
  RiskLab.scoreTransaction = scoreTransaction;
})(window.RiskLab);
