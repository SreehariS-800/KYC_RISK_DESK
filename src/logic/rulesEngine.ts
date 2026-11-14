// The rules engine.
// It reads rules as plain data (from rules.yaml) and checks them against a case's signals.
// It never runs text as code (no eval). Each condition is one comparison.

import { parse, parseDocument } from 'yaml';
import type { RiskBand } from '../types.ts';
import { SIGNAL_NAMES, type SignalValue } from './signalNames.ts';

export const OPS = ['<', '<=', '>', '>=', '==', '!=', 'in', 'not_in'] as const;
export type Op = (typeof OPS)[number];

export interface Condition {
  signal: string;
  op: Op;
  value: unknown;
}
// "all": every condition must be true. "any": at least one must be true.
export interface ConditionGroup {
  all?: Condition[];
  any?: Condition[];
}
export interface Rule {
  id: string;
  name: string;
  category: string;
  enabled: boolean;
  when: ConditionGroup;
  points: number;
  hard_stop: boolean;
  flag: string;
  suggested_action: string;
}
export interface RulesConfig {
  bands: { medium: number; high: number };
  restricted_keywords: string[];
  rules: Rule[];
}
export interface RiskResult {
  score: number;
  band: RiskBand;
  fired: Rule[];
  hardStop: boolean;
}

// Is one condition true for these signals?
export function testCondition(condition: Condition, signals: Record<string, SignalValue>): boolean {
  const actual = signals[condition.signal];
  const wanted = condition.value;
  switch (condition.op) {
    case '==':
      return actual === wanted;
    case '!=':
      return actual !== wanted;
    case 'in':
      return Array.isArray(wanted) && wanted.includes(actual);
    case 'not_in':
      return Array.isArray(wanted) && !wanted.includes(actual);
    case '<':
    case '<=':
    case '>':
    case '>=': {
      // Number comparisons are false when the signal is not a number (for example "na").
      if (typeof actual !== 'number' || typeof wanted !== 'number') return false;
      if (condition.op === '<') return actual < wanted;
      if (condition.op === '<=') return actual <= wanted;
      if (condition.op === '>') return actual > wanted;
      return actual >= wanted;
    }
    default:
      return false;
  }
}

// Is a whole group true? An empty "all" list counts as true (nothing to fail).
export function testGroup(group: ConditionGroup | undefined, signals: Record<string, SignalValue>): boolean {
  if (!group) return true;
  const allOk = (group.all ?? []).every((c) => testCondition(c, signals));
  const anyOk = group.any === undefined || group.any.some((c) => testCondition(c, signals));
  return allOk && anyOk;
}

// Score = total points of the rules that fired. The band comes from the "bands" numbers.
export function scoreCase(signals: Record<string, SignalValue>, config: RulesConfig): RiskResult {
  const fired = config.rules.filter((rule) => rule.enabled && testGroup(rule.when, signals));
  const score = fired.reduce((sum, rule) => sum + rule.points, 0);
  const band: RiskBand = score >= config.bands.high ? 'high' : score >= config.bands.medium ? 'medium' : 'low';
  return { score, band, fired, hardStop: fired.some((rule) => rule.hard_stop) };
}

// ---------- Checking that a rules file is well formed ----------

function checkGroup(group: unknown, where: string, errors: string[]): void {
  if (typeof group !== 'object' || group === null) {
    errors.push(`${where}: "when" must contain "all" or "any".`);
    return;
  }
  const g = group as Record<string, unknown>;
  if (g.all === undefined && g.any === undefined) errors.push(`${where}: "when" must contain "all" or "any".`);
  for (const key of ['all', 'any']) {
    const list = g[key];
    if (list === undefined) continue;
    if (!Array.isArray(list)) {
      errors.push(`${where}: "${key}" must be a list of conditions.`);
      continue;
    }
    list.forEach((c, i) => {
      const cond = c as Partial<Condition>;
      const at = `${where}, condition ${i + 1}`;
      if (!cond || typeof cond.signal !== 'string' || !(SIGNAL_NAMES as readonly string[]).includes(cond.signal)) {
        errors.push(`${at}: unknown signal "${String(cond?.signal)}".`);
      }
      if (!cond || !(OPS as readonly string[]).includes(String(cond.op))) {
        errors.push(`${at}: "op" must be one of ${OPS.join(' ')}.`);
      }
      if (cond && (cond.op === 'in' || cond.op === 'not_in') && !Array.isArray(cond.value)) {
        errors.push(`${at}: "${cond.op}" needs a list, like [low, medium].`);
      }
      if (cond && cond.value === undefined) errors.push(`${at}: "value" is missing.`);
    });
  }
}

// Returns a list of problems in plain English. An empty list means the config is fine.
export function validateRulesConfig(input: unknown): string[] {
  const errors: string[] = [];
  if (typeof input !== 'object' || input === null) return ['The file is empty or not a YAML mapping.'];
  const cfg = input as Partial<RulesConfig>;

  if (!cfg.bands || typeof cfg.bands.medium !== 'number' || typeof cfg.bands.high !== 'number') {
    errors.push('"bands" must have numbers for "medium" and "high".');
  } else if (cfg.bands.medium >= cfg.bands.high) {
    errors.push('"bands.medium" must be lower than "bands.high".');
  }
  if (!Array.isArray(cfg.restricted_keywords) || cfg.restricted_keywords.some((k) => typeof k !== 'string')) {
    errors.push('"restricted_keywords" must be a list of words.');
  }
  if (!Array.isArray(cfg.rules)) {
    errors.push('"rules" must be a list.');
    return errors;
  }
  const seen = new Set<string>();
  cfg.rules.forEach((rule, i) => {
    const where = `Rule ${i + 1}${rule && rule.id ? ` (${rule.id})` : ''}`;
    if (!rule || typeof rule !== 'object') {
      errors.push(`${where}: must be a mapping.`);
      return;
    }
    if (typeof rule.id !== 'string' || !rule.id) errors.push(`${where}: "id" is missing.`);
    else if (seen.has(rule.id)) errors.push(`${where}: id is used twice.`);
    else seen.add(rule.id);
    if (typeof rule.name !== 'string' || !rule.name) errors.push(`${where}: "name" is missing.`);
    if (typeof rule.enabled !== 'boolean') errors.push(`${where}: "enabled" must be true or false.`);
    if (typeof rule.points !== 'number') errors.push(`${where}: "points" must be a number.`);
    if (typeof rule.hard_stop !== 'boolean') errors.push(`${where}: "hard_stop" must be true or false.`);
    checkGroup(rule.when, where, errors);
  });
  return errors;
}

// Reads YAML text. Returns the config if it is valid, and the list of problems if not.
export function parseRulesYaml(text: string): { config?: RulesConfig; errors: string[] } {
  let raw: unknown;
  try {
    raw = parse(text);
  } catch (e) {
    return { errors: [`YAML could not be read: ${(e as Error).message.split('\n')[0]}`] };
  }
  const errors = validateRulesConfig(raw);
  if (errors.length > 0) return { errors };
  const cfg = raw as RulesConfig;
  // Fill in optional text fields so the rest of the app can rely on them.
  cfg.rules = cfg.rules.map((r) => ({
    ...r,
    category: r.category ?? 'general',
    flag: r.flag ?? r.name,
    suggested_action: r.suggested_action ?? '',
  }));
  return { config: cfg, errors: [] };
}

// Switches one rule on or off inside the YAML text, keeping comments and layout as they are.
export function setRuleEnabled(yamlText: string, ruleId: string, enabled: boolean): string {
  const doc = parseDocument(yamlText);
  const rules = (doc.toJS() as Partial<RulesConfig>).rules ?? [];
  const index = rules.findIndex((rule) => rule.id === ruleId);
  if (index < 0) return yamlText;
  doc.setIn(['rules', index, 'enabled'], enabled);
  return doc.toString();
}
