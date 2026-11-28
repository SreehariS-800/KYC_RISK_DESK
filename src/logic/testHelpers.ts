// Shared helpers for the tests. Not used by the app itself.

import { findPersona } from '../config/index.ts';
import placeholderRulesYaml from './fixtures/placeholder-rules.yaml?raw';
import type { Capture, Case, PageKind, PageSnapshot } from '../types.ts';
import { applicationFromPersona } from './application.ts';
import { decideItem, markEmptyOptionalNotRequired, newCase, setMcc, setRiskReview, submitApplication } from './caseActions.ts';
import { listItems } from './items.ts';
import { parseRulesYaml, type RulesConfig } from './rulesEngine.ts';

export const NOW = '2026-11-01T10:00:00.000Z';
export const TODAY = new Date(NOW);

// The tests score cases against a fixed copy of the original placeholder rules
// (fixtures/placeholder-rules.yaml), never against src/config/rules.yaml.
// So editing the real rules can never make a test fail.
export const PLACEHOLDER_RULES_YAML: string = placeholderRulesYaml;
export function placeholderRules(): RulesConfig {
  return parseRulesYaml(PLACEHOLDER_RULES_YAML).config!;
}

// A made-up captured website. Each entry is [kind, text, headings].
export function fakeCapture(pages: [PageKind | 'home' | 'other', string, string[]?][]): Capture {
  const snapshots: PageSnapshot[] = pages.map(([kind, text, headings], i) => ({
    url: `https://test.demo/${kind}-${i}.html`,
    openUrl: `demo-sites/test/${kind}-${i}.html`,
    kind,
    title: kind,
    heading: kind,
    headings: headings ?? [],
    excerpt: text.slice(0, 100),
    text,
    capturedAt: NOW,
  }));
  return { status: 'captured', note: 'test', pages: snapshots, capturedAt: NOW };
}

// A full policy set, so a test site has nothing missing unless the test removes it.
export const POLICY_SET: [PageKind, string][] = [
  ['terms', 'terms text'],
  ['privacy', 'privacy text'],
  ['refund', 'refund text'],
  ['contact', 'write to shop@test.demo or call 90000 00101'],
];

// A submitted case built from a persona in personas.json.
export function submittedCase(personaId: string, id = 'KYC-9001', capture?: Capture): Case {
  const c = newCase(id, NOW);
  c.app = applicationFromPersona(findPersona(personaId)!, NOW);
  c.app.capture = capture;
  for (const page of capture?.pages ?? []) {
    if (page.kind !== 'home' && page.kind !== 'other' && !c.app.links[page.kind]) c.app.links[page.kind] = page.url;
  }
  return submitApplication(c, NOW);
}

// The same case after the agent has cleared everything: all items approved,
// empty optional ones marked Not required, MCC set and risk reviewed.
export function fullyReviewed(c: Case): Case {
  let next = setMcc(c, '5499', '5499', NOW);
  for (const def of listItems(next)) {
    if (def.provided) next = decideItem(next, def.key, { status: 'approved' }, NOW);
  }
  next = markEmptyOptionalNotRequired(next, NOW);
  // Anything still empty and not optional is waved through by hand for the test.
  for (const def of listItems(next)) {
    if (next.items[def.key].status === 'not_provided') next = decideItem(next, def.key, { status: 'not_required' }, NOW);
  }
  return setRiskReview(next, true, 'Reviewed in a test', NOW);
}
