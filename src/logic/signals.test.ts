import { describe, expect, it } from 'vitest';
import { classifyPage, demoSiteSlug } from './capture.ts';
import { assessCase } from './risk.ts';
import { SIGNAL_NAMES } from './signalNames.ts';
import { placeholderRules, fakeCapture, POLICY_SET, submittedCase, TODAY } from './testHelpers.ts';
import { textSimilarity } from './websiteChecks.ts';

const rules = placeholderRules();
const cleanSite = () => fakeCapture([['home', 'fresh tea posted from our little shop every single day'], ['products', 'tea and teapots', ['Teas', 'Teapots']], ...POLICY_SET]);

describe('signals for a clean sole proprietor', () => {
  const c = submittedCase('teapot-tales', 'KYC-9001', cleanSite());
  const { signals, result } = assessCase(c, [c], rules, TODAY);

  it('has a value for every signal name', () => {
    for (const name of SIGNAL_NAMES) expect(signals[name], name).not.toBeUndefined();
  });
  it('identity checks pass', () => {
    expect(signals.entity_type).toBe('proprietor');
    expect(signals.pan_verified).toBe(true);
    expect(signals.pan_type_matches_entity).toBe(true);
    expect(signals.pan_name_match).toBe(100);
    expect(signals.aadhaar_otp_verified).toBe(true);
    expect(signals.gstin_provided).toBe(true);
    expect(signals.gstin_active).toBe(true);
    expect(signals.gstin_pan_match).toBe(true);
  });
  it('registry signals are "na" for an entity with no registry', () => {
    expect(signals.registry_status).toBe('na');
    expect(signals.signatory_in_registry).toBe('na');
  });
  it('business age comes from the GST registration date', () => {
    // Registered 2022-04-11, "today" is 2026-11-01.
    expect(signals.business_age_months).toBe(55);
  });
  it('bank and website checks pass', () => {
    expect(signals.bank_verified).toBe(true);
    expect(signals.bank_name_match).toBe(100);
    expect(signals.website_reachable).toBe(true);
    expect(signals.missing_policy_pages).toBe(0);
    expect(signals.contact_details_found).toBe(true);
    expect(signals.restricted_keyword_hits).toBe(0);
    expect(signals.product_category_count).toBe(2);
    expect(signals.app_only).toBe(false);
  });
  it('carries the declared numbers', () => {
    expect(signals.declared_monthly_volume).toBe(250000);
    expect(signals.avg_ticket_size).toBe(450);
    expect(signals.requested_international).toBe(false);
    expect(signals.mcc_risk_tier).toBe('low');
  });
  it('scores zero with the shipped rules', () => {
    expect(result.score).toBe(0);
    expect(result.band).toBe('low');
  });
});

describe('signals for the problem cases', () => {
  it('bank name mismatch fires R001', () => {
    const c = submittedCase('giggle-pickle');
    const { signals, result } = assessCase(c, [c], rules, TODAY);
    expect(signals.bank_verified).toBe(true);
    expect(signals.bank_name_match).toBeLessThan(70);
    expect(result.fired.map((r) => r.id)).toContain('R001');
  });
  it('a personal PAN on an LLP does not fit the entity', () => {
    const c = submittedCase('wobbly-ladder');
    const { signals } = assessCase(c, [c], rules, TODAY);
    expect(signals.pan_type_matches_entity).toBe(false);
    expect(signals.registry_status).toBe('active');
    expect(signals.signatory_in_registry).toBe(true);
  });
  it('a struck-off company fires the hard stop', () => {
    const c = submittedCase('dusty-attic');
    const { signals, result } = assessCase(c, [c], rules, TODAY);
    expect(signals.registry_status).toBe('struck_off');
    expect(result.hardStop).toBe(true);
    expect(result.band).toBe('high');
  });
  it('an app-only merchant is not marked for missing policy pages', () => {
    const c = submittedCase('jolly-jalebi');
    const { signals, result } = assessCase(c, [c], rules, TODAY);
    expect(signals.app_only).toBe(true);
    expect(signals.website_reachable).toBe(false);
    expect(result.fired.map((r) => r.id)).not.toContain('R002');
  });
  it('counts missing policy pages and restricted keywords', () => {
    const site = fakeCapture([['home', 'a miracle cure with guaranteed returns'], ['products', 'tonic', ['Tonics']], ['contact', 'no details here']]);
    const c = submittedCase('miracle-mango', 'KYC-9001', site);
    const { signals, checks } = assessCase(c, [c], rules, TODAY);
    expect(signals.missing_policy_pages).toBe(3); // terms, privacy, refund
    expect(signals.restricted_keyword_hits).toBe(2);
    expect(signals.contact_details_found).toBe(false);
    expect(checks.policyMissing).toEqual(['terms', 'privacy', 'refund']);
  });
});

describe('links between merchants', () => {
  const text = 'handy gadgets for your phone delivered fast we pick small useful phone accessories and send them out the same day';
  const a = submittedCase('zippy-zebra', 'KYC-9001', fakeCapture([['home', `Zippy Zebra ${text}`], ...POLICY_SET]));
  const b = submittedCase('speedy-stripe', 'KYC-9002', fakeCapture([['home', `Speedy Stripe ${text}`], ...POLICY_SET]));
  const other = submittedCase('teapot-tales', 'KYC-9003', cleanSite());
  const all = [a, b, other];

  it('finds the shared phone and the look-alike website', () => {
    const { signals, links, result } = assessCase(a, all, rules, TODAY);
    expect(signals.shared_contact_count).toBe(1);
    expect(signals.website_similarity_max).toBeGreaterThanOrEqual(80);
    expect(links).toHaveLength(1);
    expect(links[0].caseId).toBe('KYC-9002');
    expect(links[0].reasons.join(' ')).toMatch(/Same phone number.*Similar website/);
    expect(result.fired.map((r) => r.id)).toContain('R005');
  });
  it('an unrelated merchant has no links', () => {
    const { signals, links } = assessCase(other, all, rules, TODAY);
    expect(links).toEqual([]);
    expect(signals.shared_contact_count).toBe(0);
    expect(signals.bank_account_shared_count).toBe(0);
    expect(signals.shared_address_count).toBe(0);
  });
  it('counts a shared bank account and address', () => {
    const twin = structuredClone(other);
    twin.id = 'KYC-9004';
    twin.app.phone = '9000000999';
    twin.app.email = 'someone@else.example';
    const { signals, links } = assessCase(other, [other, twin], rules, TODAY);
    expect(signals.bank_account_shared_count).toBe(1);
    expect(signals.shared_address_count).toBe(1);
    expect(signals.shared_contact_count).toBe(0);
    expect(links[0].reasons).toEqual(expect.arrayContaining(['Same bank account', 'Same address']));
  });
  it('ignores drafts', () => {
    const draft = structuredClone(b);
    draft.status = 'draft';
    expect(assessCase(a, [a, draft], rules, TODAY).links).toEqual([]);
  });
});

describe('website helpers', () => {
  it('text similarity is 100 for the same text and low for different text', () => {
    const t = 'one two three four five six seven eight';
    expect(textSimilarity(t, t)).toBe(100);
    expect(textSimilarity(t, 'apples and pears are sold here every day')).toBe(0);
    expect(textSimilarity('', t)).toBe(0);
  });
  it('recognises demo-site addresses', () => {
    expect(demoSiteSlug('https://teapot-tales.demo')).toBe('teapot-tales');
    expect(demoSiteSlug('https://teapot-tales.demo/terms.html')).toBe('teapot-tales');
    expect(demoSiteSlug('http://localhost:5173/demo-sites/doodle-den/index.html')).toBe('doodle-den');
    expect(demoSiteSlug('https://pintu-teaches.example')).toBeUndefined();
  });
  it('works out which page is which', () => {
    const page = (path: string, heading: string, linkTexts: string[] = []) => classifyPage({ path, heading, linkTexts });
    expect(page('terms.html', 'Terms and conditions')).toBe('terms');
    expect(page('privacy.html', 'Privacy policy')).toBe('privacy');
    expect(page('refund.html', 'Refund and cancellation')).toBe('refund');
    expect(page('shipping.html', 'Shipping and delivery')).toBe('shipping');
    expect(page('contact.html', 'Contact us')).toBe('contact');
    expect(page('products.html', 'Commissions', ['Commissions'])).toBe('products');
    expect(page('p7.html', 'Our prices', ['Pricing'])).toBe('pricing');
    expect(page('about.html', 'About Teapot Tales', ['About'])).toBe('other');
  });
});
