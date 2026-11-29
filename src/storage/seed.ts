// Builds the sample cases shown on the agent desk when the demo is first opened
// (and again after "Reset demo data").
// Each case is made by replaying real actions (submit, reject, send back, activate...)
// so the seeded cases behave exactly like ones made by hand.

import { findPersona } from '../config/index.ts';
import type { Capture, Case } from '../types.ts';
import { applicationFromPersona } from '../logic/application.ts';
import {
  activate, decideItem, markEmptyOptionalNotRequired, markItemsFixed, newCase, raiseCustomRequest,
  rejectApplication, replyCustomRequest, resubmit, sendBack, setMcc, setRiskReview, submitApplication,
} from '../logic/caseActions.ts';
import { listItems } from '../logic/items.ts';

export type CaptureFn = (websiteUrl: string, now: string) => Promise<Capture | undefined>;

export async function buildSeedCases(today: Date, capture: CaptureFn): Promise<Case[]> {
  // "3 days ago at 11:00", as a timestamp.
  const at = (daysAgo: number, hour = 11, minute = 0): string => {
    const d = new Date(today);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };

  // Capture every seeded website up front, all at once, instead of one case at a time.
  // This is what keeps the first visit fast. Each case then gets its own copy
  // stamped with that case's own date, so the "Captured on" times stay as before.
  const seedPersonaIds = ['moonbeam-kites', 'giggle-pickle', 'doodle-den', 'everything-bazaar', 'wobbly-ladder', 'dusty-attic', 'miracle-mango', 'zippy-zebra', 'speedy-stripe', 'quiet-thunder', 'sikka-swap'];
  const urls = [...new Set(seedPersonaIds.map((id) => findPersona(id)!.websiteUrl).filter((u): u is string => !!u))];
  const captured = new Map(await Promise.all(urls.map(async (url) => [url, await capture(url, '')] as const)));
  function captureFor(url: string, when: string): Capture | undefined {
    const shared = captured.get(url);
    if (!shared) return undefined;
    const copy = structuredClone(shared);
    copy.capturedAt = when;
    for (const page of copy.pages) page.capturedAt = when;
    return copy;
  }

  let nextNumber = 1001;
  // Starts a case from a persona and submits it (unless it is left as a draft).
  async function start(personaId: string, daysAgo: number, draftUpToStep?: number): Promise<Case> {
    const persona = findPersona(personaId)!;
    const created = at(daysAgo, 10, 15);
    let c = newCase(`KYC-${nextNumber++}`, created);
    c.app = applicationFromPersona(persona, created, draftUpToStep ?? 5);
    if (draftUpToStep) {
      c.formStep = draftUpToStep + 1;
      return c;
    }
    if (c.app.websiteUrl) {
      c.app.capture = captureFor(c.app.websiteUrl, created);
      // Link fields are prefilled from the capture, as they would be in the form.
      for (const page of c.app.capture?.pages ?? []) {
        if (page.kind !== 'home' && page.kind !== 'other' && !c.app.links[page.kind]) c.app.links[page.kind] = page.url;
      }
    }
    c = submitApplication(c, at(daysAgo, 10, 40));
    return c;
  }

  // Approves every item the merchant provided, except the keys listed.
  function approveAll(c: Case, when: string, except: string[] = []): Case {
    for (const def of listItems(c)) {
      if (def.provided && !def.agentOnly && !except.includes(def.key) && c.items[def.key]?.status === 'submitted') {
        c = decideItem(c, def.key, { status: 'approved' }, when);
      }
    }
    return c;
  }

  const cases: Case[] = [];

  // 1. Clean low-risk company, fully activated.
  let c = await start('moonbeam-kites', 12);
  c = approveAll(c, at(11, 12));
  c = markEmptyOptionalNotRequired(c, at(11, 12, 5));
  c = setMcc(c, '5945', '5945', at(11, 12, 10));
  c = decideItem(c, 'mcc', { status: 'approved' }, at(11, 12, 11));
  c = setRiskReview(c, true, 'Clean profile. Registry active, bank name matches, all policy pages present.', at(11, 12, 20));
  c = activate(c, ['upi', 'cards', 'netbanking', 'wallets'], at(11, 12, 30));
  cases.push(c);

  // 2. Bank name mismatch, waiting for review.
  cases.push(await start('giggle-pickle', 2));

  // 3. Missing policy pages. The agent rejected two pages and sent the case back.
  c = await start('doodle-den', 6);
  c = decideItem(c, 'legal_name', { status: 'approved' }, at(5, 15));
  c = decideItem(c, 'pan', { status: 'approved' }, at(5, 15, 2));
  c = decideItem(c, 'aadhaar', { status: 'approved' }, at(5, 15, 3));
  c = decideItem(c, 'page_terms', { status: 'rejected', reasonCode: 'PAGE_MISSING', note: 'Please publish a terms and conditions page and share the link.' }, at(5, 15, 10));
  c = decideItem(c, 'page_refund', { status: 'rejected', reasonCode: 'PAGE_MISSING', note: 'Please publish a refund and cancellation policy.' }, at(5, 15, 12));
  c = sendBack(c, at(5, 15, 20));
  cases.push(c);

  // 4. Mixed-catalogue store.
  cases.push(await start('everything-bazaar', 1));

  // 5. LLP that gave a personal PAN (4th letter P instead of F).
  cases.push(await start('wobbly-ladder', 3));

  // 6. Struck-off company. Rejected.
  c = await start('dusty-attic', 9);
  c = decideItem(c, 'cin', { status: 'rejected', reasonCode: 'CHECK_FAILED', note: 'Registry shows the company as struck off.' }, at(8, 14));
  c = rejectApplication(c, 'CHECK_FAILED', 'The company is struck off in the registry, so it cannot be onboarded.', at(8, 14, 15));
  cases.push(c);

  // 7. Restricted wording on the website.
  cases.push(await start('miracle-mango', 4));

  // 8. First of two look-alike websites that share a phone number.
  cases.push(await start('zippy-zebra', 5));

  // 9. Second look-alike. Was sent back once, then fixed and resubmitted.
  c = await start('speedy-stripe', 7);
  c = decideItem(c, 'page_contact', { status: 'rejected', reasonCode: 'PAGE_INCOMPLETE', note: 'Add a postal address to the contact page.' }, at(6, 16));
  c = sendBack(c, at(6, 16, 5));
  c = markItemsFixed(c, ['page_contact'], at(3, 9, 30));
  c = resubmit(c, at(3, 9, 35));
  cases.push(c);

  // 10. An unfinished draft (only the first two steps filled in).
  cases.push(await start('paper-boat', 1, 2));

  // 11. App-only LLP. The agent asked a question; the merchant replied and resubmitted.
  c = await start('quiet-thunder', 8);
  c = raiseCustomRequest(c, 'Share a link to the refund policy shown inside your app.', at(7, 13));
  c = sendBack(c, at(7, 13, 5));
  c = replyCustomRequest(c, '1', { text: 'Refunds are covered under Settings > Help in the app. The same text is at this link.', link: 'https://apps.example/quiet-thunder/refunds' }, at(2, 17));
  c = resubmit(c, at(2, 17, 5));
  cases.push(c);

  // 12. Declared "software", but the website sells crypto. The restricted-wording rule
  //     flagged it; the agent read the pages and set the crypto category code (6051),
  //     which makes it a hard stop (rule R004). Next step for the agent: reject.
  c = await start('sikka-swap', 3);
  c = decideItem(c, 'legal_name', { status: 'approved' }, at(2, 11));
  c = decideItem(c, 'pan', { status: 'approved' }, at(2, 11, 2));
  c = decideItem(c, 'aadhaar', { status: 'approved' }, at(2, 11, 3));
  c = setMcc(c, '6051', '6051', at(2, 11, 20));
  cases.push(c);

  return cases;
}
