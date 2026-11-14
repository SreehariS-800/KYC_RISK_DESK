// Linked merchants: other cases that share something with this one
// (bank account, phone, email, address, or a look-alike website).

import type { Case } from '../types.ts';
import type { WebsiteChecks } from './websiteChecks.ts';

export const SIMILAR_WEBSITE_PERCENT = 80; // at or above this, two sites count as look-alikes

export interface LinkedMerchant {
  caseId: string;
  name: string;
  reasons: string[];
}

// "12 Kettle Lane, Chai Nagar" and "12 kettle lane chai nagar" should count as the same address.
function tidyAddress(address: string): string {
  return address.toLowerCase().replace(/[^a-z0-9]/g, '');
}
const sameText = (a: string, b: string) => a.trim() !== '' && a.trim().toLowerCase() === b.trim().toLowerCase();

export function sharesBankAccount(a: Case, b: Case): boolean {
  return a.app.bank.accountNumber !== '' && a.app.bank.accountNumber === b.app.bank.accountNumber && sameText(a.app.bank.ifsc, b.app.bank.ifsc);
}
export function sharesPhone(a: Case, b: Case): boolean {
  return sameText(a.app.phone, b.app.phone);
}
export function sharesEmail(a: Case, b: Case): boolean {
  return sameText(a.app.email, b.app.email);
}
export function sharesAddress(a: Case, b: Case): boolean {
  const mine = [a.app.registeredAddress, a.app.operatingAddress].map(tidyAddress).filter(Boolean);
  const theirs = [b.app.registeredAddress, b.app.operatingAddress].map(tidyAddress).filter(Boolean);
  return mine.some((address) => theirs.includes(address));
}

// Every other submitted case that is linked to this one, with the reasons.
export function findLinkedMerchants(c: Case, allCases: Case[], checks: WebsiteChecks): LinkedMerchant[] {
  const linked: LinkedMerchant[] = [];
  for (const other of allCases) {
    if (other.id === c.id || other.status === 'draft') continue;
    const reasons: string[] = [];
    if (sharesBankAccount(c, other)) reasons.push('Same bank account');
    if (sharesPhone(c, other)) reasons.push('Same phone number');
    if (sharesEmail(c, other)) reasons.push('Same email');
    if (sharesAddress(c, other)) reasons.push('Same address');
    const similarity = checks.similar.find((s) => s.caseId === other.id)?.percent ?? 0;
    if (similarity >= SIMILAR_WEBSITE_PERCENT) reasons.push(`Similar website (${similarity}%)`);
    if (reasons.length > 0) linked.push({ caseId: other.id, name: other.app.brandName || other.app.legalName, reasons });
  }
  return linked;
}
