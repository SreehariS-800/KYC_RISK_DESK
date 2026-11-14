// Puts the risk pieces together for a case:
// website checks -> signals -> rules -> score and band, plus linked merchants.
// Nothing here is saved. It is worked out again whenever cases or rules change,
// which is why editing a rule re-scores every case straight away.

import { DEFAULT_RULES_YAML } from '../config/index.ts';
import type { Case } from '../types.ts';
import { findLinkedMerchants, type LinkedMerchant } from './links.ts';
import { parseRulesYaml, scoreCase, type RiskResult, type RulesConfig } from './rulesEngine.ts';
import type { Signals } from './signalNames.ts';
import { computeSignals } from './signals.ts';
import { runWebsiteChecks, type WebsiteChecks } from './websiteChecks.ts';

export interface Assessment {
  checks: WebsiteChecks;
  signals: Signals;
  links: LinkedMerchant[];
  result: RiskResult;
}

// Reads the rules text. If it is broken, falls back to the rules shipped with the app.
export function loadRules(rulesYaml: string): RulesConfig {
  return parseRulesYaml(rulesYaml).config ?? parseRulesYaml(DEFAULT_RULES_YAML).config!;
}

export function assessCase(c: Case, allCases: Case[], config: RulesConfig, today: Date = new Date()): Assessment {
  const checks = runWebsiteChecks(c, allCases, config.restricted_keywords);
  const signals = computeSignals(c, allCases, checks, today);
  const links = findLinkedMerchants(c, allCases, checks);
  return { checks, signals, links, result: scoreCase(signals, config) };
}

// Assesses every case. The last answer is remembered so screens that ask
// repeatedly (queue, case page, dashboard) do not redo the work.
let lastCases: Case[] | undefined;
let lastYaml: string | undefined;
let lastAnswer = new Map<string, Assessment>();

export function assessAll(cases: Case[], rulesYaml: string): Map<string, Assessment> {
  if (cases === lastCases && rulesYaml === lastYaml) return lastAnswer;
  const config = loadRules(rulesYaml);
  const today = new Date();
  lastAnswer = new Map(cases.map((c) => [c.id, assessCase(c, cases, config, today)]));
  lastCases = cases;
  lastYaml = rulesYaml;
  return lastAnswer;
}
