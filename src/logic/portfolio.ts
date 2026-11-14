// Numbers for the portfolio dashboard: counts by status, band and MCC tier,
// the rules that fire most, groups of linked merchants, and time to decision.

import type { Case, CaseStatus, MccTier, RiskBand } from '../types.ts';
import type { Assessment } from './risk.ts';
import type { Rule } from './rulesEngine.ts';

export interface LinkedGroup {
  members: { caseId: string; name: string }[];
  reasons: string[];
}
export interface Portfolio {
  byStatus: Record<CaseStatus, number>;
  byBand: Record<RiskBand, number>;
  byTier: Record<MccTier, number>;
  ruleCounts: { rule: Rule; count: number }[];
  groups: LinkedGroup[];
  decidedCount: number;
  averageHoursToDecision: number | undefined;
}

export function buildPortfolio(cases: Case[], assessments: Map<string, Assessment>): Portfolio {
  const byStatus: Record<CaseStatus, number> = { draft: 0, submitted: 0, action_required: 0, resubmitted: 0, activated: 0, rejected: 0 };
  const byBand: Record<RiskBand, number> = { low: 0, medium: 0, high: 0 };
  const byTier: Record<MccTier, number> = { low: 0, medium: 0, high: 0, restricted: 0 };
  const fired = new Map<string, { rule: Rule; count: number }>();

  for (const c of cases) {
    byStatus[c.status]++;
    const assessment = assessments.get(c.id);
    if (c.status === 'draft' || !assessment) continue; // drafts are not scored
    byBand[assessment.result.band]++;
    byTier[assessment.signals.mcc_risk_tier as MccTier]++;
    for (const rule of assessment.result.fired) {
      const entry = fired.get(rule.id) ?? { rule, count: 0 };
      entry.count++;
      fired.set(rule.id, entry);
    }
  }

  // Linked-merchant groups: if A is linked to B and B to C, all three are one group.
  const groupOf = new Map<string, string>(); // case id -> id of the group's first member
  const find = (id: string): string => {
    const parent = groupOf.get(id) ?? id;
    return parent === id ? id : find(parent);
  };
  const reasonsByGroup = new Map<string, Set<string>>();
  for (const c of cases) {
    for (const link of assessments.get(c.id)?.links ?? []) {
      const a = find(c.id);
      const b = find(link.caseId);
      if (a !== b) groupOf.set(b, a);
    }
  }
  const membersByGroup = new Map<string, { caseId: string; name: string }[]>();
  for (const c of cases) {
    const links = assessments.get(c.id)?.links ?? [];
    if (c.status === 'draft' || links.length === 0) continue;
    const root = find(c.id);
    membersByGroup.set(root, [...(membersByGroup.get(root) ?? []), { caseId: c.id, name: c.app.brandName || c.app.legalName }]);
    const reasons = reasonsByGroup.get(root) ?? new Set<string>();
    // "Similar website (94%)" -> "Similar website", so the same reason is listed once.
    for (const link of links) for (const reason of link.reasons) reasons.add(reason.replace(/ \(.*\)$/, ''));
    reasonsByGroup.set(root, reasons);
  }
  const groups: LinkedGroup[] = [...membersByGroup.entries()].map(([root, members]) => ({
    members,
    reasons: [...(reasonsByGroup.get(root) ?? [])],
  }));

  // Average time from submission to the final decision (activated or rejected).
  const decided = cases.filter((c) => c.submittedAt && c.decidedAt);
  const totalHours = decided.reduce((sum, c) => sum + (Date.parse(c.decidedAt!) - Date.parse(c.submittedAt!)) / 3_600_000, 0);

  return {
    byStatus,
    byBand,
    byTier,
    ruleCounts: [...fired.values()].sort((a, b) => b.count - a.count),
    groups,
    decidedCount: decided.length,
    averageHoursToDecision: decided.length > 0 ? totalHours / decided.length : undefined,
  };
}
