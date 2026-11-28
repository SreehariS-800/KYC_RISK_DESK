import { describe, expect, it } from 'vitest';
import { PERSONAS } from '../config/index.ts';
import { buildSeedCases } from '../storage/seed.ts';
import { checkActivationGate } from './activationGate.ts';
import {
  activate, canSendBack, decideItem, markItemsFixed, raiseCustomRequest, rejectApplication, replyCustomRequest,
  resubmit, resubmitBlockers, sendBack,
} from './caseActions.ts';
import { stepProblems } from './formRules.ts';
import { listItems } from './items.ts';
import { assessCase } from './risk.ts';
import { placeholderRules, fakeCapture, fullyReviewed, NOW, POLICY_SET, submittedCase, TODAY } from './testHelpers.ts';
import { verifyAadhaarOtp, verifyPan, pennyDrop } from './verifications.ts';

const site = () => fakeCapture([['home', 'a small shop'], ['products', 'things', ['Things']], ...POLICY_SET]);

describe('review items per entity type', () => {
  const keys = (personaId: string) => listItems(submittedCase(personaId)).filter((d) => d.tab === 'identity').map((d) => d.key);
  it('individual', () => expect(keys('pintu-teaches')).toEqual(['legal_name', 'pan', 'aadhaar', 'other_docs']));
  it('sole proprietor', () => expect(keys('teapot-tales')).toEqual(['legal_name', 'pan', 'aadhaar', 'business_proof', 'other_docs']));
  it('LLP', () => expect(keys('jolly-jalebi')).toEqual(['legal_name', 'llpin', 'pan', 'doc_llp_deed', 'gstin', 'udyam', 'signatory', 'other_docs']));
  it('company (asking for international adds IEC)', () =>
    expect(keys('cloud-nine-cushions')).toEqual(['legal_name', 'cin', 'pan', 'doc_moa', 'doc_aoa', 'gstin', 'signatory', 'iec', 'other_docs']));
  it('partnership', () => expect(keys('hopscotch-toys')).toEqual(['legal_name', 'pan', 'doc_partnership_deed', 'partners', 'aadhaar', 'gstin', 'other_docs']));
});

describe('sample personas', () => {
  it('every fresh persona fills a complete, submittable form', () => {
    for (const persona of PERSONAS.filter((p) => p.fresh)) {
      // Demo-site personas get their page links from the website capture.
      const capture = persona.websiteUrl?.endsWith('.demo') ? site() : undefined;
      const c = submittedCase(persona.id, 'KYC-9001', capture);
      expect(stepProblems(c.app, 6), persona.id).toEqual([]);
    }
  });
  it('never stores a full Aadhaar number, only the last 4 digits', () => {
    for (const persona of PERSONAS) {
      const saved = JSON.stringify(submittedCase(persona.id));
      for (const full of [persona.aadhaar, persona.signatory?.aadhaar]) {
        if (full) expect(saved.includes(full), persona.id).toBe(false);
      }
    }
    expect(submittedCase('teapot-tales').app.aadhaar.last4).toBe('0101');
  });
});

describe('simulated checks', () => {
  it('a value not in the test data is "Not found in demo data"', () => {
    expect(verifyPan('ZZZPZ0000Z').message).toBe('Not found in demo data');
    expect(pennyDrop('123456789', 'DEMO0000001', 'X').message).toBe('Not found in demo data');
  });
  it('one Aadhaar test number fails, and a wrong OTP fails', () => {
    expect(verifyAadhaarOtp('000099999999', '123456').verified).toBe(false);
    expect(verifyAadhaarOtp('000011110101', '000000').verified).toBe(false);
    expect(verifyAadhaarOtp('000011110101', '123456').verified).toBe(true);
  });
});

describe('send back and resubmit', () => {
  it('runs the whole loop and keeps the item history', () => {
    let c = submittedCase('teapot-tales', 'KYC-9001', site());
    expect(canSendBack(c)).toBe(false); // nothing rejected yet

    c = decideItem(c, 'bank', { status: 'rejected', reasonCode: 'BANK_MISMATCH', note: 'Send a cancelled cheque.' }, NOW);
    expect(canSendBack(c)).toBe(true);

    c = sendBack(c, NOW);
    expect(c.status).toBe('action_required');
    const email = c.emails.at(-1)!;
    expect(email.kind).toBe('action_required');
    expect(email.body).toContain('Bank account: Bank account name does not match the legal name. Send a cancelled cheque.');

    expect(resubmitBlockers(c)).toEqual(['Fix: Bank account']);
    c = markItemsFixed(c, ['bank'], NOW);
    expect(resubmitBlockers(c)).toEqual([]);

    c = resubmit(c, NOW);
    expect(c.status).toBe('resubmitted');
    expect(c.resubmissionCount).toBe(1);
    expect(c.items.bank.status).toBe('submitted');
    expect(c.items.bank.history.map((h) => `${h.actor}:${h.status}`)).toEqual(['merchant:submitted', 'agent:rejected', 'merchant:submitted']);
  });

  it('a custom request comes back as a Submitted item', () => {
    let c = submittedCase('teapot-tales', 'KYC-9001', site());
    c = raiseCustomRequest(c, 'Add a contact number to your website', NOW);
    expect(c.items.custom_1.status).toBe('not_provided');
    expect(canSendBack(c)).toBe(true);
    c = sendBack(c, NOW);
    expect(c.emails.at(-1)!.body).toContain('Add a contact number to your website');
    expect(resubmitBlockers(c)).toEqual(['Reply to: Add a contact number to your website']);

    c = replyCustomRequest(c, '1', { text: 'Done', link: 'https://teapot-tales.demo/contact.html' }, NOW);
    expect(c.items.custom_1.status).toBe('submitted');
    expect(resubmitBlockers(c)).toEqual([]);
    expect(resubmit(c, NOW).status).toBe('resubmitted');
  });
});

describe('final decisions', () => {
  it('activation records the products and writes the email', () => {
    let c = fullyReviewed(submittedCase('teapot-tales', 'KYC-9001', site()));
    c = activate(c, ['upi', 'cards'], NOW);
    expect(c.status).toBe('activated');
    expect(c.activatedProducts).toEqual(['upi', 'cards']);
    expect(c.emails.map((e) => e.kind)).toEqual(['submitted', 'activated']);
    expect(c.emails.at(-1)!.body).toContain('- UPI\n- Cards');
  });
  it('rejection is final and writes the email', () => {
    const c = rejectApplication(submittedCase('dusty-attic'), 'CHECK_FAILED', 'Struck off.', NOW);
    expect(c.status).toBe('rejected');
    expect(c.emails.at(-1)!.kind).toBe('rejected');
    expect(canSendBack(c)).toBe(false);
  });
  it('every action is written to the activity log with an actor', () => {
    let c = submittedCase('teapot-tales', 'KYC-9001', site());
    c = decideItem(c, 'pan', { status: 'approved' }, NOW);
    expect(c.log.map((l) => l.actor)).toEqual(['merchant', 'merchant', 'system', 'agent']);
    expect(c.log.at(-1)!.text).toBe('Proprietor PAN: Approved');
  });
});

describe('seed data', () => {
  it('covers all five entity types and all six case statuses', async () => {
    const cases = await buildSeedCases(TODAY, async () => site());
    expect(cases.length).toBeGreaterThanOrEqual(10);
    expect(cases.length).toBeLessThanOrEqual(12);
    expect(new Set(cases.map((c) => c.app.entityType)).size).toBe(5);
    expect(new Set(cases.map((c) => c.status))).toEqual(new Set(['draft', 'submitted', 'action_required', 'resubmitted', 'activated', 'rejected']));
  });
  it('the seeded activated case really passes the activation gate', async () => {
    const cases = await buildSeedCases(TODAY, async () => site());
    const activated = cases.find((c) => c.status === 'activated')!;
    // Look at it as it was just before activation.
    const before = { ...activated, status: 'submitted' as const };
    const gate = checkActivationGate(before, assessCase(before, [before], placeholderRules(), TODAY).result);
    expect(gate.conditions.map((c) => c.blocking)).toEqual([[], [], [], []]);
  });
});
