// What must be filled in before the merchant can leave each step of the form.
// Each function returns a list of problems in plain words. An empty list means "go ahead".
//
// Rule of thumb used throughout: the FORMAT must be right and each check must have been RUN.
// A check that fails (PAN not found, name mismatch...) does not block the merchant.
// The agent sees the failed check and decides.

import type { Application } from '../types.ts';
import { REQUIRED_DOCS } from './application.ts';
import { DOC_LABEL } from './items.ts';
import {
  checkAccountNumber, checkCinFormat, checkEmail, checkGstinFormat, checkIfscFormat, checkLlpinFormat,
  checkPanFormat, checkPhone, checkUdyamFormat, checkUrl,
} from './validators.ts';

const filled = (value: string) => value.trim().length > 0;

function step1(app: Application): string[] {
  const problems: string[] = [];
  if (!filled(app.legalName)) problems.push('Enter the legal name.');
  if (!checkEmail(app.email).ok) problems.push('Enter a contact email.');
  if (!checkPhone(app.phone).ok) problems.push('Enter a 10-digit contact mobile number.');
  return problems;
}

function step2(app: Application): string[] {
  const problems: string[] = [];
  const type = app.entityType;

  if (!checkPanFormat(app.pan.value).ok) problems.push('Enter a PAN in the right format.');
  else if (!app.pan.result) problems.push('Press "Verify" next to the PAN.');

  if (type === 'individual' || type === 'proprietor' || type === 'partnership') {
    if (!app.aadhaar.result) problems.push('Complete the Aadhaar OTP check.');
  }
  if (filled(app.gstin.value)) {
    if (!checkGstinFormat(app.gstin.value).ok) problems.push('Fix the GSTIN format, or clear the field.');
    else if (!app.gstin.result) problems.push('Press "Verify" next to the GSTIN.');
  }
  if (filled(app.udyam.value)) {
    if (!checkUdyamFormat(app.udyam.value).ok) problems.push('Fix the Udyam number format, or clear the field.');
    else if (!app.udyam.result) problems.push('Press "Verify" next to the Udyam number.');
  }
  if (type === 'proprietor' && !filled(app.gstin.value) && !filled(app.udyam.value) && app.docs.business_proof.length === 0) {
    problems.push('Give one business proof: a GSTIN, a Udyam number or a document.');
  }
  if (type === 'company') {
    if (!checkCinFormat(app.cin.value).ok) problems.push('Enter a CIN in the right format.');
    else if (!app.cin.result) problems.push('Press "Fetch from registry" next to the CIN.');
  }
  if (type === 'llp') {
    if (!checkLlpinFormat(app.llpin.value).ok) problems.push('Enter an LLPIN in the right format.');
    else if (!app.llpin.result) problems.push('Press "Fetch from registry" next to the LLPIN.');
  }
  for (const slot of REQUIRED_DOCS[type]) {
    if (app.docs[slot].length === 0) problems.push(`Add the ${DOC_LABEL[slot]}.`);
  }
  if (type === 'company' || type === 'llp') {
    const s = app.signatory;
    if (!filled(s.name) || !filled(s.designation)) problems.push('Enter the authorised signatory’s name and designation.');
    if (!checkPanFormat(s.pan.value).ok) problems.push('Enter the signatory’s PAN in the right format.');
    else if (!s.pan.result) problems.push('Press "Verify" next to the signatory’s PAN.');
    if (!s.aadhaar.result) problems.push('Complete the signatory’s Aadhaar OTP check.');
  }
  if (type === 'partnership') {
    const complete = app.partners.filter((p) => filled(p.name) && checkPanFormat(p.pan.value).ok);
    if (complete.length < 2) problems.push('Enter the name and PAN of at least two partners.');
    if (app.partners.some((p) => (filled(p.name) || filled(p.pan.value)) && !(filled(p.name) && checkPanFormat(p.pan.value).ok))) {
      problems.push('Every partner needs both a name and a PAN in the right format.');
    } else if (app.partners.some((p) => filled(p.pan.value) && !p.pan.result)) {
      problems.push('Press "Verify" next to each partner’s PAN.');
    }
  }
  return problems;
}

function step3(app: Application): string[] {
  const problems: string[] = [];
  if (!filled(app.brandName)) problems.push('Enter the merchant or brand name.');
  if (!filled(app.websiteUrl) && !filled(app.appLink)) problems.push('Give a website address or an app link (at least one).');
  if (filled(app.websiteUrl) && !checkUrl(app.websiteUrl).ok) problems.push('The website address must start with https://');
  if (filled(app.appLink) && !checkUrl(app.appLink).ok) problems.push('The app link must start with https://');
  if (!filled(app.links.products)) problems.push('Give the link to your products or services page.');
  for (const [kind, link] of Object.entries(app.links)) {
    if (filled(link) && !checkUrl(link).ok) problems.push(`The ${kind} link must start with https://`);
  }
  return problems;
}

function step4(app: Application): string[] {
  const problems: string[] = [];
  if (!filled(app.description)) problems.push('Describe what you sell and to whom.');
  if (!filled(app.category)) problems.push('Pick a business category.');
  if (!(app.monthlyVolume > 0)) problems.push('Enter the expected monthly volume.');
  if (!(app.avgTicket > 0)) problems.push('Enter the average ticket size.');
  if (!filled(app.registeredAddress)) problems.push('Enter the registered address.');
  if (!filled(app.operatingAddress)) problems.push('Enter the operating address.');
  if (app.products.length === 0) problems.push('Pick at least one product.');
  if (app.products.includes('international') && app.docs.iec.length === 0) {
    problems.push('International payments need an IEC certificate. Add the document.');
  }
  return problems;
}

function step5(app: Application): string[] {
  const problems: string[] = [];
  const bank = app.bank;
  if (!filled(bank.holderName)) problems.push('Enter the account holder name.');
  const account = checkAccountNumber(bank.accountNumber, bank.accountNumberAgain);
  if (!account.ok) problems.push(account.message);
  if (!checkIfscFormat(bank.ifsc).ok) problems.push('Enter an IFSC in the right format.');
  if (account.ok && checkIfscFormat(bank.ifsc).ok && !bank.result) problems.push('Press "Verify account" to run the penny drop.');
  return problems;
}

export const STEP_TITLES = [
  'Business type and basics',
  'Identity and documents',
  'Website and app',
  'Business details',
  'Bank account',
  'Review and submit',
];

export function stepProblems(app: Application, step: number): string[] {
  if (step === 1) return step1(app);
  if (step === 2) return step2(app);
  if (step === 3) return step3(app);
  if (step === 4) return step4(app);
  if (step === 5) return step5(app);
  // Step 6 (review): everything before it must be complete.
  return [1, 2, 3, 4, 5].flatMap((s) => stepProblems(app, s));
}
