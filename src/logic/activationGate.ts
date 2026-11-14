// The activation gate.
// Products can be switched on only when all four conditions below are true.
// The Activation tab shows each one with a tick or a cross and names what is blocking.

import { PRODUCTS, type ProductDef } from '../config/index.ts';
import type { Case } from '../types.ts';
import { ITEM_STATUS_LABEL, listItems } from './items.ts';
import { testGroup, type RiskResult } from './rulesEngine.ts';
import type { Signals } from './signalNames.ts';

export interface GateCondition {
  label: string;
  ok: boolean;
  blocking: string[]; // what is in the way, in plain words (empty when ok)
  tab: string; // the case-page tab where this can be fixed
}
export interface GateResult {
  conditions: GateCondition[];
  canActivate: boolean;
}

export function checkActivationGate(c: Case, risk: RiskResult): GateResult {
  const defs = listItems(c);
  const statusOf = (key: string) => c.items[key]?.status ?? 'not_provided';
  const labelOf = (key: string) => defs.find((d) => d.key === key)?.label ?? key;

  // 1. Every review item is Approved or Not required.
  //    (So nothing is left as Not provided, Submitted or Rejected.)
  const undecided = defs.filter((d) => !['approved', 'not_required'].includes(statusOf(d.key)));
  const condition1: GateCondition = {
    label: 'Every review item is Approved or Not required',
    ok: undecided.length === 0,
    blocking: undecided.map((d) => `${d.label}: ${ITEM_STATUS_LABEL[statusOf(d.key)]}`),
    tab: undecided[0]?.tab === 'other' ? 'overview' : undecided[0]?.tab ?? 'overview',
  };

  // 2. These must be Approved. "Not required" is not enough for them.
  const mustApprove = ['legal_name', 'page_products', 'bank'];
  const blocking2 = mustApprove.filter((key) => statusOf(key) !== 'approved').map((key) => `${labelOf(key)} must be Approved`);
  if (statusOf('website') !== 'approved' && statusOf('app') !== 'approved') {
    blocking2.push('Website or App: at least one must be Approved');
  }
  const condition2: GateCondition = {
    label: 'Legal name, products page, bank account, and a website or app are Approved',
    ok: blocking2.length === 0,
    blocking: blocking2,
    tab: statusOf('legal_name') !== 'approved' ? 'identity' : statusOf('bank') !== 'approved' ? 'bank' : 'website',
  };

  // 3. MCC and NPCI MCC are set.
  const blocking3: string[] = [];
  if (!c.mcc) blocking3.push('MCC is not set');
  if (!c.npciMcc) blocking3.push('NPCI MCC is not set');
  const condition3: GateCondition = { label: 'MCC and NPCI MCC are set', ok: blocking3.length === 0, blocking: blocking3, tab: 'business' };

  // 4. Risk reviewed is ticked with a note, and no hard-stop rule has fired.
  const blocking4: string[] = [];
  if (!c.riskReview.reviewed || !c.riskReview.note.trim()) blocking4.push('Risk reviewed is not ticked (a note is needed)');
  for (const rule of risk.fired) {
    if (rule.hard_stop) blocking4.push(`Hard-stop rule fired: ${rule.id} ${rule.name}`);
  }
  const condition4: GateCondition = {
    label: 'Risk is reviewed and no hard-stop rule has fired',
    ok: blocking4.length === 0,
    blocking: blocking4,
    tab: 'risk',
  };

  const conditions = [condition1, condition2, condition3, condition4];
  return { conditions, canActivate: conditions.every((condition) => condition.ok) };
}

// ---------- Products ----------

export interface ProductChoice {
  product: ProductDef;
  requested: boolean; // the merchant asked for it
  eligible: boolean;
  reason: string; // why it is greyed out (empty when eligible)
}

// Which products can be switched on for this case, using the rules in products.yaml.
export function productChoices(c: Case, signals: Signals): ProductChoice[] {
  return PRODUCTS.map((product) => {
    const requested = c.app.products.includes(product.id);
    const rulesOk = testGroup(product.eligible_when, signals);
    const itemOk = !product.requires_item || c.items[product.requires_item]?.status === 'approved';
    const eligible = rulesOk && itemOk;
    return { product, requested, eligible, reason: eligible ? '' : product.reason || 'Not eligible' };
  });
}
