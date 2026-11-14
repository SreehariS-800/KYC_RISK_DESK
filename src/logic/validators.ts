// Format checks. These are real: they test the shape of what was typed.
// They do not prove the ID exists. That is the job of verifications.ts.

import type { EntityType } from '../types.ts';

export interface Check {
  ok: boolean;
  message: string; // empty when ok
}
const pass: Check = { ok: true, message: '' };
const fail = (message: string): Check => ({ ok: false, message });

// The 4th letter of a PAN says what kind of holder it belongs to.
export const PAN_LETTER_FOR_ENTITY: Record<EntityType, string> = {
  individual: 'P',
  proprietor: 'P',
  company: 'C',
  llp: 'F',
  partnership: 'F',
};

// Tidy up typed IDs: remove spaces, make upper case.
export function clean(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase();
}

// PAN looks like AAAAA9999A: 5 letters, 4 digits, 1 letter.
export function checkPanFormat(value: string): Check {
  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(clean(value))) {
    return fail('PAN must be 5 letters, 4 digits, then 1 letter (like AAAAA9999A).');
  }
  return pass;
}

// The 4th letter must fit the entity: P for a person, C for a company, F for a firm or LLP.
export function checkPanFitsEntity(value: string, entity: EntityType): Check {
  const expected = PAN_LETTER_FOR_ENTITY[entity];
  const actual = clean(value).charAt(3);
  if (actual !== expected) {
    return fail(`The 4th letter of this PAN is "${actual}". For this business type it should be "${expected}".`);
  }
  return pass;
}

// GSTIN is 15 characters: 2 digits (state), the 10-character PAN, 1 character, Z, 1 character.
export function checkGstinFormat(value: string): Check {
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(clean(value))) {
    return fail('GSTIN must be 15 characters: 2 digits, the PAN, then 3 more characters.');
  }
  return pass;
}

// Characters 3 to 12 of a GSTIN must be the PAN of the same business.
export function checkGstinMatchesPan(gstin: string, pan: string): Check {
  if (clean(gstin).slice(2, 12) !== clean(pan)) {
    return fail('Characters 3 to 12 of the GSTIN must be the same as the PAN.');
  }
  return pass;
}

// CIN: L or U, 5 digits, 2 letters, 4 digits, 3 letters, 6 digits.
export function checkCinFormat(value: string): Check {
  if (!/^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/.test(clean(value))) {
    return fail('CIN must look like U00000XX2021PTC000102 (21 characters).');
  }
  return pass;
}

// LLPIN: 3 letters, a dash, 4 digits.
export function checkLlpinFormat(value: string): Check {
  if (!/^[A-Z]{3}-[0-9]{4}$/.test(clean(value))) {
    return fail('LLPIN must look like AAA-1234.');
  }
  return pass;
}

// Udyam: UDYAM-XX-00-0000000.
export function checkUdyamFormat(value: string): Check {
  if (!/^UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}$/.test(clean(value))) {
    return fail('Udyam number must look like UDYAM-XX-00-0000000.');
  }
  return pass;
}

// IFSC: 4 letters, a zero, then 6 letters or digits.
export function checkIfscFormat(value: string): Check {
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(clean(value))) {
    return fail('IFSC must be 4 letters, a zero, then 6 characters (like DEMO0000101).');
  }
  return pass;
}

// Aadhaar: 12 digits. In this demo only test numbers starting with 0000 are accepted,
// so nobody can type a real one by mistake.
export function checkAadhaarFormat(value: string): Check {
  const digits = value.replace(/\s+/g, '');
  if (!/^[0-9]{12}$/.test(digits)) return fail('Aadhaar must be 12 digits.');
  if (!digits.startsWith('0000')) {
    return fail('Use a demo test number starting with 0000. Never type a real Aadhaar here.');
  }
  return pass;
}

// Bank account: digits only, and typed the same way twice.
export function checkAccountNumber(value: string, again: string): Check {
  if (!/^[0-9]{9,18}$/.test(value.trim())) return fail('Account number must be 9 to 18 digits.');
  if (value.trim() !== again.trim()) return fail('The two account numbers do not match.');
  return pass;
}

export function checkEmail(value: string): Check {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? pass : fail('Enter an email address like name@shop.example.');
}

export function checkPhone(value: string): Check {
  return /^[6-9][0-9]{9}$/.test(value.replace(/\s+/g, '')) ? pass : fail('Enter a 10-digit mobile number.');
}

export function checkUrl(value: string): Check {
  try {
    const u = new URL(value.trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? pass : fail('Link must start with http:// or https://');
  } catch {
    return fail('Enter a full link starting with https://');
  }
}
