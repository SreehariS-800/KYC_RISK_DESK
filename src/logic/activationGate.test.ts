import { describe, expect, it } from 'vitest';
import { checkActivationGate, productChoices } from './activationGate.ts';
import { decideItem, setMcc, setRiskReview } from './caseActions.ts';
import { assessCase } from './risk.ts';
import { placeholderRules, fakeCapture, fullyReviewed, NOW, POLICY_SET, submittedCase, TODAY } from './testHelpers.ts';

const rules = placeholderRules();
const site = () => fakeCapture([['home', 'a small shop'], ['products', 'things', ['Things']], ...POLICY_SET]);
const gateFor = (c: ReturnType<typeof submittedCase>) => checkActivationGate(c, assessCase(c, [c], rules, TODAY).result);

describe('activation gate', () => {
  it('blocks a freshly submitted case on all four conditions', () => {
    const gate = gateFor(submittedCase('teapot-tales', 'KYC-9001', site()));
    expect(gate.canActivate).toBe(false);
    expect(gate.conditions.map((c) => c.ok)).toEqual([false, false, false, false]);
    expect(gate.conditions[0].blocking.join(' ')).toMatch(/Legal name: Submitted/);
    expect(gate.conditions[2].blocking).toEqual(['MCC is not set', 'NPCI MCC is not set']);
  });

  it('passes when everything is cleared', () => {
    const gate = gateFor(fullyReviewed(submittedCase('teapot-tales', 'KYC-9001', site())));
    expect(gate.conditions.map((c) => c.blocking)).toEqual([[], [], [], []]);
    expect(gate.canActivate).toBe(true);
  });

  it('condition 1: one rejected or undecided item blocks', () => {
    let c = fullyReviewed(submittedCase('teapot-tales', 'KYC-9001', site()));
    c = decideItem(c, 'page_terms', { status: 'rejected', reasonCode: 'PAGE_MISSING', note: 'x' }, NOW);
    const gate = gateFor(c);
    expect(gate.conditions[0].ok).toBe(false);
    expect(gate.conditions[0].blocking).toEqual(['Terms and conditions page: Rejected']);
    expect(gate.canActivate).toBe(false);
  });

  it('condition 2: "Not required" is not enough for legal name, products page or bank', () => {
    for (const key of ['legal_name', 'page_products', 'bank']) {
      let c = fullyReviewed(submittedCase('teapot-tales', 'KYC-9001', site()));
      c = decideItem(c, key, { status: 'not_required' }, NOW);
      const gate = gateFor(c);
      expect(gate.conditions[0].ok, key).toBe(true);
      expect(gate.conditions[1].ok, key).toBe(false);
      expect(gate.canActivate, key).toBe(false);
    }
  });

  it('condition 2: needs the website or the app approved, either one', () => {
    let c = fullyReviewed(submittedCase('teapot-tales', 'KYC-9001', site()));
    c = decideItem(c, 'website', { status: 'not_required' }, NOW);
    expect(gateFor(c).conditions[1].blocking).toEqual(['Website or App: at least one must be Approved']);

    // An app-only merchant passes on the app alone.
    const appOnly = fullyReviewed(submittedCase('jolly-jalebi'));
    expect(appOnly.items.website.status).toBe('not_required');
    expect(appOnly.items.app.status).toBe('approved');
    expect(gateFor(appOnly).conditions[1].ok).toBe(true);
  });

  it('condition 3: both MCC codes must be set', () => {
    let c = fullyReviewed(submittedCase('teapot-tales', 'KYC-9001', site()));
    c = setMcc(c, '5499', '', NOW);
    const gate = gateFor(c);
    expect(gate.conditions[2].blocking).toEqual(['NPCI MCC is not set']);
    expect(gate.canActivate).toBe(false);
  });

  it('condition 4: risk must be reviewed with a note', () => {
    let c = fullyReviewed(submittedCase('teapot-tales', 'KYC-9001', site()));
    c = setRiskReview(c, false, '', NOW);
    expect(gateFor(c).conditions[3].ok).toBe(false);
    // Ticking without a note does not count.
    c = setRiskReview(c, true, '   ', NOW);
    expect(c.riskReview.reviewed).toBe(false);
    expect(gateFor(c).canActivate).toBe(false);
  });

  it('condition 4: a fired hard-stop rule blocks even when all else is cleared', () => {
    const c = fullyReviewed(submittedCase('dusty-attic'));
    const gate = gateFor(c);
    expect(gate.conditions.slice(0, 3).every((cond) => cond.ok)).toBe(true);
    expect(gate.conditions[3].blocking.join(' ')).toMatch(/Hard-stop rule fired: R004/);
    expect(gate.canActivate).toBe(false);
  });
});

describe('products', () => {
  const choicesFor = (c: ReturnType<typeof submittedCase>) => productChoices(c, assessCase(c, [c], rules, TODAY).signals);
  const find = (c: ReturnType<typeof submittedCase>, id: string) => choicesFor(c).find((ch) => ch.product.id === id)!;

  it('lists all eight products and marks the ones the merchant asked for', () => {
    const c = submittedCase('teapot-tales', 'KYC-9001', site());
    const choices = choicesFor(c);
    expect(choices.map((ch) => ch.product.id)).toEqual(['upi', 'cards', 'netbanking', 'wallets', 'payment_links', 'subscriptions', 'payouts', 'international']);
    expect(choices.filter((ch) => ch.requested).map((ch) => ch.product.id)).toEqual(['upi', 'cards', 'payment_links']);
  });

  it('greys out a product with the reason from products.yaml', () => {
    const individual = submittedCase('pintu-teaches');
    expect(find(individual, 'subscriptions').eligible).toBe(false);
    expect(find(individual, 'subscriptions').reason).toMatch(/not offered to individuals/);
    expect(find(individual, 'upi').eligible).toBe(true);
  });

  it('international needs the merchant to ask AND the IEC item to be Approved', () => {
    const notAsked = submittedCase('teapot-tales', 'KYC-9001', site());
    expect(notAsked.items.iec).toBeUndefined(); // the IEC item only exists when asked for
    expect(find(notAsked, 'international').eligible).toBe(false);

    let asked = submittedCase('cloud-nine-cushions', 'KYC-9002', site());
    expect(asked.items.iec.status).toBe('submitted');
    expect(find(asked, 'international').eligible).toBe(false);
    asked = decideItem(asked, 'iec', { status: 'approved' }, NOW);
    expect(find(asked, 'international').eligible).toBe(true);
  });
});
