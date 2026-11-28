import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES_YAML } from '../config/index.ts';
import { SIGNAL_NAMES } from './signalNames.ts';
import { PLACEHOLDER_RULES_YAML } from './testHelpers.ts';
import { parseRulesYaml, scoreCase, setRuleEnabled, testCondition, testGroup, type RulesConfig } from './rulesEngine.ts';

const signals = { bank_name_match: 40, entity_type: 'llp', pan_verified: true, business_age_months: 'na', mcc_risk_tier: 'high' };

describe('conditions', () => {
  it('compares numbers', () => {
    expect(testCondition({ signal: 'bank_name_match', op: '<', value: 70 }, signals)).toBe(true);
    expect(testCondition({ signal: 'bank_name_match', op: '<=', value: 40 }, signals)).toBe(true);
    expect(testCondition({ signal: 'bank_name_match', op: '>', value: 40 }, signals)).toBe(false);
    expect(testCondition({ signal: 'bank_name_match', op: '>=', value: 40 }, signals)).toBe(true);
  });
  it('compares for equality', () => {
    expect(testCondition({ signal: 'entity_type', op: '==', value: 'llp' }, signals)).toBe(true);
    expect(testCondition({ signal: 'entity_type', op: '!=', value: 'llp' }, signals)).toBe(false);
    expect(testCondition({ signal: 'pan_verified', op: '==', value: true }, signals)).toBe(true);
  });
  it('checks lists with in and not_in', () => {
    expect(testCondition({ signal: 'mcc_risk_tier', op: 'in', value: ['high', 'restricted'] }, signals)).toBe(true);
    expect(testCondition({ signal: 'mcc_risk_tier', op: 'not_in', value: ['high', 'restricted'] }, signals)).toBe(false);
    expect(testCondition({ signal: 'mcc_risk_tier', op: 'in', value: 'high' }, signals)).toBe(false);
  });
  it('number comparisons are false for "na"', () => {
    expect(testCondition({ signal: 'business_age_months', op: '<', value: 6 }, signals)).toBe(false);
    expect(testCondition({ signal: 'business_age_months', op: '>=', value: 0 }, signals)).toBe(false);
  });
  it('an unknown operator is never true', () => {
    expect(testCondition({ signal: 'bank_name_match', op: 'eval' as never, value: 'process.exit()' }, signals)).toBe(false);
  });
});

describe('groups', () => {
  const yes = { signal: 'entity_type', op: '==' as const, value: 'llp' };
  const no = { signal: 'entity_type', op: '==' as const, value: 'company' };
  it('"all" needs every condition', () => {
    expect(testGroup({ all: [yes, yes] }, signals)).toBe(true);
    expect(testGroup({ all: [yes, no] }, signals)).toBe(false);
  });
  it('"any" needs at least one', () => {
    expect(testGroup({ any: [no, yes] }, signals)).toBe(true);
    expect(testGroup({ any: [no, no] }, signals)).toBe(false);
  });
  it('an empty "all" is true', () => {
    expect(testGroup({ all: [] }, signals)).toBe(true);
  });
});

describe('scoring', () => {
  const config: RulesConfig = {
    bands: { medium: 30, high: 60 },
    restricted_keywords: [],
    rules: [
      { id: 'A', name: 'a', category: 'x', enabled: true, when: { all: [{ signal: 'bank_name_match', op: '<', value: 70 }] }, points: 25, hard_stop: false, flag: '', suggested_action: '' },
      { id: 'B', name: 'b', category: 'x', enabled: true, when: { all: [{ signal: 'entity_type', op: '==', value: 'llp' }] }, points: 10, hard_stop: true, flag: '', suggested_action: '' },
      { id: 'C', name: 'c', category: 'x', enabled: false, when: { all: [] }, points: 100, hard_stop: true, flag: '', suggested_action: '' },
    ],
  };
  it('adds the points of fired rules and skips disabled ones', () => {
    const result = scoreCase(signals, config);
    expect(result.fired.map((r) => r.id)).toEqual(['A', 'B']);
    expect(result.score).toBe(35);
  });
  it('picks the band from the thresholds', () => {
    expect(scoreCase(signals, config).band).toBe('medium');
    expect(scoreCase({ ...signals, bank_name_match: 100, entity_type: 'company' }, config).band).toBe('low');
    expect(scoreCase(signals, { ...config, bands: { medium: 10, high: 35 } }).band).toBe('high');
  });
  it('reports a hard stop only when a hard-stop rule fired', () => {
    expect(scoreCase(signals, config).hardStop).toBe(true);
    expect(scoreCase({ ...signals, entity_type: 'company' }, config).hardStop).toBe(false);
  });
});

describe('reading rules.yaml', () => {
  // The one test that reads the real rules file. It checks the file is usable,
  // not what the rules say, so you can change the rules freely.
  it('the shipped rules.yaml is valid and only uses known signals', () => {
    const { config, errors } = parseRulesYaml(DEFAULT_RULES_YAML);
    expect(errors).toEqual([]);
    for (const rule of config!.rules) {
      for (const cond of [...(rule.when.all ?? []), ...(rule.when.any ?? [])]) {
        expect(SIGNAL_NAMES as readonly string[], rule.id).toContain(cond.signal);
      }
    }
  });
  it('the test copy of the placeholder rules is valid', () => {
    const { config, errors } = parseRulesYaml(PLACEHOLDER_RULES_YAML);
    expect(errors).toEqual([]);
    expect(config!.rules).toHaveLength(5);
  });
  it('reports broken YAML', () => {
    expect(parseRulesYaml('bands: [unclosed').errors[0]).toMatch(/YAML could not be read/);
  });
  it('reports an unknown signal, a bad operator and a missing list', () => {
    const text = `
bands: { medium: 30, high: 60 }
restricted_keywords: []
rules:
  - id: X1
    name: test
    enabled: true
    points: 5
    hard_stop: false
    when:
      all:
        - { signal: not_a_signal, op: "<", value: 1 }
        - { signal: bank_name_match, op: "~", value: 1 }
        - { signal: mcc_risk_tier, op: in, value: high }
`;
    const errors = parseRulesYaml(text).errors.join('\n');
    expect(errors).toMatch(/unknown signal "not_a_signal"/);
    expect(errors).toMatch(/"op" must be one of/);
    expect(errors).toMatch(/needs a list/);
  });
  it('reports bands in the wrong order and duplicate ids', () => {
    const text = `
bands: { medium: 60, high: 30 }
restricted_keywords: []
rules:
  - { id: X1, name: a, enabled: true, points: 1, hard_stop: false, when: { all: [] } }
  - { id: X1, name: b, enabled: true, points: 1, hard_stop: false, when: { all: [] } }
`;
    const errors = parseRulesYaml(text).errors.join('\n');
    expect(errors).toMatch(/must be lower than/);
    expect(errors).toMatch(/id is used twice/);
  });
  it('switches a rule off and keeps the comments', () => {
    const text = setRuleEnabled(PLACEHOLDER_RULES_YAML, 'R003', false);
    const { config } = parseRulesYaml(text);
    expect(config!.rules.find((r) => r.id === 'R003')!.enabled).toBe(false);
    expect(config!.rules.find((r) => r.id === 'R001')!.enabled).toBe(true);
    expect(text).toContain('# Every rule below is a PLACEHOLDER');
  });
});
