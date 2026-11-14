// Simulated verifications.
// A real PA would call a PAN, GST, registry or bank service here.
// The demo looks the value up in src/config/test-identities.json instead.
// A value that is not in that file returns "Not found in demo data".

import { TEST_IDENTITIES } from '../config/index.ts';
import type { AadhaarResult, BankResult, GstinResult, PanResult, RegistryResult, UdyamResult } from '../types.ts';
import { clean } from './validators.ts';
import { nameMatch } from './nameMatch.ts';

const NOT_FOUND = 'Not found in demo data';

export function verifyPan(value: string): PanResult {
  const hit = TEST_IDENTITIES.pan.find((p) => p.value === clean(value));
  if (!hit) return { found: false, valid: false, name: '', message: NOT_FOUND };
  if (hit.status !== 'valid') return { found: true, valid: false, name: hit.name, message: 'PAN is inactive' };
  return { found: true, valid: true, name: hit.name, message: 'PAN is valid' };
}

// Step 1 of Aadhaar OTP: can an OTP be sent to this number?
export function canSendAadhaarOtp(fullNumber: string): boolean {
  const hit = TEST_IDENTITIES.aadhaar.find((a) => a.value === fullNumber.replace(/\s+/g, ''));
  return !!hit && hit.result === 'verified';
}

// Step 2: check the OTP. The demo OTP is always the one in test-identities.json.
export function verifyAadhaarOtp(fullNumber: string, otp: string): AadhaarResult {
  const hit = TEST_IDENTITIES.aadhaar.find((a) => a.value === fullNumber.replace(/\s+/g, ''));
  if (!hit) return { verified: false, name: '', message: NOT_FOUND };
  if (hit.result !== 'verified') return { verified: false, name: '', message: 'Aadhaar verification failed for this number' };
  if (otp.trim() !== TEST_IDENTITIES.otp) return { verified: false, name: '', message: 'Wrong OTP' };
  return { verified: true, name: hit.name, message: 'Aadhaar verified by OTP' };
}

export function verifyGstin(value: string): GstinResult {
  const hit = TEST_IDENTITIES.gstin.find((g) => g.value === clean(value));
  if (!hit) {
    return { found: false, active: false, legalName: '', tradeName: '', status: '', registeredOn: '', address: '', message: NOT_FOUND };
  }
  const active = hit.status === 'Active';
  return {
    found: true, active, legalName: hit.legalName, tradeName: hit.tradeName, status: hit.status,
    registeredOn: hit.registeredOn, address: hit.address,
    message: active ? 'GSTIN is active' : `GSTIN is ${hit.status.toLowerCase()}`,
  };
}

export function verifyUdyam(value: string): UdyamResult {
  const hit = TEST_IDENTITIES.udyam.find((u) => u.value === clean(value));
  if (!hit) return { found: false, name: '', enterpriseType: '', registeredOn: '', message: NOT_FOUND };
  return { found: true, name: hit.name, enterpriseType: hit.enterpriseType, registeredOn: hit.registeredOn, message: 'Udyam registration found' };
}

// Company (CIN) and LLP (LLPIN) lookups return the same kind of registry record.
export function fetchRegistry(kind: 'cin' | 'llpin', value: string): RegistryResult {
  const hit = TEST_IDENTITIES[kind].find((r) => r.value === clean(value));
  if (!hit) {
    return {
      found: false, status: 'not_found', name: '', incorporatedOn: '', authorisedCapital: 0, paidUpCapital: 0,
      people: [], address: '', listed: false, message: NOT_FOUND,
    };
  }
  const status = hit.status === 'active' ? 'active' : 'struck_off';
  return {
    found: true, status, name: hit.name, incorporatedOn: hit.incorporatedOn,
    authorisedCapital: hit.authorisedCapital, paidUpCapital: hit.paidUpCapital,
    people: hit.people, address: hit.address, listed: hit.listed,
    message: status === 'active' ? 'Registry record is active' : 'Registry record is struck off',
  };
}

// Simulated penny drop: "send Re 1 to the account and read back the name the bank returns".
export function pennyDrop(accountNumber: string, ifsc: string, legalName: string): BankResult {
  const bankName = (TEST_IDENTITIES.banks as Record<string, string>)[clean(ifsc).slice(0, 4)] ?? 'Unknown demo bank';
  const hit = TEST_IDENTITIES.bank.find((b) => b.accountNumber === accountNumber.trim() && b.ifsc === clean(ifsc));
  if (!hit) return { verified: false, nameAtBank: '', nameMatch: 0, bankName, message: NOT_FOUND };
  if (hit.result !== 'verified') {
    return { verified: false, nameAtBank: '', nameMatch: 0, bankName, message: 'Penny drop failed: account closed or invalid' };
  }
  return {
    verified: true, nameAtBank: hit.nameAtBank, nameMatch: nameMatch(hit.nameAtBank, legalName), bankName,
    message: 'Penny drop succeeded',
  };
}
