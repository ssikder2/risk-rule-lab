// rules.js — the rule library and the default rule setup.
//
// A "rule" has a fixed condition (does this transaction look risky in this way?).
// A "setup" is what the visitor edits: which rules are on, how many points each
// adds, and the two score cutoffs that turn a total into approve / review / decline.

window.RiskLab = window.RiskLab || {};

(function (RiskLab) {
  "use strict";

  // Categories whose goods are easy to resell, so fraudsters like them.
  const HIGH_RESALE_CATEGORIES = ["electronics", "gift_cards"];

  const RULES = [
    {
      id: "newDevice",
      label: "New device",
      shortLabel: "New device",
      description: "The device was first seen today.",
      defaultPoints: 25,
      matches: (tx) => tx.deviceAgeDays === 0,
    },
    {
      id: "countryMismatch",
      label: "Shipping country differs from card country",
      shortLabel: "Country mismatch",
      description: "Card issued in one country, order shipped to another.",
      defaultPoints: 20,
      matches: (tx) => tx.cardCountry !== tx.shipCountry,
    },
    {
      id: "bigAmount",
      label: "Amount over 5x the account's usual",
      shortLabel: "Over 5x usual",
      description: "Order total is more than five times this account's typical order.",
      defaultPoints: 30,
      matches: (tx) => tx.amount > 5 * tx.usualAmount,
    },
    {
      id: "manyAttempts",
      label: "3+ attempts in 10 minutes",
      shortLabel: "3+ attempts",
      description: "Repeated tries in a short window, typical of card testing.",
      defaultPoints: 30,
      matches: (tx) => tx.recentAttempts >= 3,
    },
    {
      id: "newAccount",
      label: "Account younger than 14 days",
      shortLabel: "New account",
      description: "Fresh accounts have no purchase history to trust.",
      defaultPoints: 15,
      matches: (tx) => tx.accountAgeDays < 14,
    },
    {
      id: "highResale",
      label: "High-resale category",
      shortLabel: "High resale",
      description: "Electronics or gift cards.",
      defaultPoints: 10,
      matches: (tx) => HIGH_RESALE_CATEGORIES.includes(tx.category),
    },
  ];

  // A score at or above reviewAt goes to review; at or above declineAt is declined.
  const DEFAULT_REVIEW_AT = 40;
  const DEFAULT_DECLINE_AT = 70;

  function createDefaultSetup() {
    const rules = {};
    RULES.forEach((rule) => {
      rules[rule.id] = { enabled: true, points: rule.defaultPoints };
    });
    return { rules: rules, reviewAt: DEFAULT_REVIEW_AT, declineAt: DEFAULT_DECLINE_AT };
  }

  // Independent copy, so a saved version is not changed by later edits.
  function copySetup(setup) {
    return JSON.parse(JSON.stringify(setup));
  }

  RiskLab.RULES = RULES;
  RiskLab.createDefaultSetup = createDefaultSetup;
  RiskLab.copySetup = copySetup;
})(window.RiskLab);
