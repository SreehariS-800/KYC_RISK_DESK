// Helpers for the merchant's application form:
// a blank application, the bundled sample documents, and "Fill with sample data".

import { TEST_IDENTITIES, type Persona } from '../config/index.ts';
import type { Application, DocRef, DocSlot, EntityType } from '../types.ts';
import { fetchRegistry, pennyDrop, verifyAadhaarOtp, verifyGstin, verifyPan, verifyUdyam } from './verifications.ts';

export function emptyApplication(): Application {
  return {
    entityType: 'individual',
    legalName: '',
    email: '',
    phone: '',
    pan: { value: '' },
    aadhaar: { last4: '' },
    gstin: { value: '' },
    udyam: { value: '' },
    cin: { value: '' },
    llpin: { value: '' },
    signatory: { name: '', designation: '', pan: { value: '' }, aadhaar: { last4: '' } },
    partners: [
      { name: '', pan: { value: '' } },
      { name: '', pan: { value: '' } },
    ],
    docs: { business_proof: [], llp_deed: [], moa: [], aoa: [], partnership_deed: [], iec: [], other: [] },
    brandName: '',
    websiteUrl: '',
    appLink: '',
    links: { products: '', terms: '', privacy: '', pricing: '', shipping: '', refund: '', contact: '' },
    description: '',
    category: '',
    monthlyVolume: 0,
    avgTicket: 0,
    registeredAddress: '',
    operatingAddress: '',
    products: [],
    bank: { holderName: '', accountNumber: '', accountNumberAgain: '', ifsc: '' },
  };
}

// Which document uploads each entity type must give.
export const REQUIRED_DOCS: Record<EntityType, DocSlot[]> = {
  individual: [],
  proprietor: [],
  llp: ['llp_deed'],
  company: ['moa', 'aoa'],
  partnership: ['partnership_deed'],
};

// A bundled sample file, watermarked SAMPLE. Lives in public/sample-docs/.
export function sampleDoc(slot: DocSlot, now: string): DocRef {
  return {
    id: `sample-${slot}`,
    name: `sample-${slot.replace(/_/g, '-')}.svg`,
    source: 'sample',
    url: `sample-docs/${slot}.svg`,
    mime: 'image/svg+xml',
    addedAt: now,
  };
}

// Fills one step of the form from a persona and runs the same simulated checks
// the merchant would run by hand. Returns a new application; the old one is not changed.
export function fillStep(app: Application, persona: Persona, step: number, now: string): Application {
  const next: Application = structuredClone(app);

  if (step === 1) {
    next.entityType = persona.entityType;
    next.legalName = persona.legalName;
    next.email = persona.email;
    next.phone = persona.phone;
  }

  if (step === 2) {
    next.pan = { value: persona.pan, result: verifyPan(persona.pan) };
    if (persona.aadhaar) {
      // Only the last 4 digits are kept. The full test number is used once, for the OTP check.
      next.aadhaar = { last4: persona.aadhaar.slice(-4), result: verifyAadhaarOtp(persona.aadhaar, TEST_IDENTITIES.otp) };
    }
    next.gstin = persona.gstin ? { value: persona.gstin, result: verifyGstin(persona.gstin) } : { value: '' };
    next.udyam = persona.udyam ? { value: persona.udyam, result: verifyUdyam(persona.udyam) } : { value: '' };
    next.cin = persona.cin ? { value: persona.cin, result: fetchRegistry('cin', persona.cin) } : { value: '' };
    next.llpin = persona.llpin ? { value: persona.llpin, result: fetchRegistry('llpin', persona.llpin) } : { value: '' };
    if (persona.signatory) {
      const s = persona.signatory;
      next.signatory = {
        name: s.name,
        designation: s.designation,
        pan: { value: s.pan, result: verifyPan(s.pan) },
        aadhaar: { last4: s.aadhaar.slice(-4), result: verifyAadhaarOtp(s.aadhaar, TEST_IDENTITIES.otp) },
      };
    }
    if (persona.partners) {
      next.partners = persona.partners.map((p) => ({ name: p.name, pan: { value: p.pan, result: verifyPan(p.pan) } }));
    }
    for (const slot of REQUIRED_DOCS[persona.entityType]) next.docs[slot] = [sampleDoc(slot, now)];
    if (persona.entityType === 'proprietor' && !persona.gstin && !persona.udyam) {
      next.docs.business_proof = [sampleDoc('business_proof', now)];
    }
  }

  if (step === 3) {
    next.brandName = persona.brandName;
    next.websiteUrl = persona.websiteUrl ?? '';
    next.appLink = persona.appLink ?? '';
    next.links = { ...emptyApplication().links, ...(persona.links ?? {}) };
    next.capture = undefined; // the website step captures the site again after this
  }

  if (step === 4) {
    next.description = persona.description;
    next.category = persona.category;
    next.monthlyVolume = persona.monthlyVolume;
    next.avgTicket = persona.avgTicket;
    next.registeredAddress = persona.registeredAddress;
    next.operatingAddress = persona.operatingAddress;
    next.products = [...persona.products];
    next.docs.iec = persona.products.includes('international') ? [sampleDoc('iec', now)] : [];
  }

  if (step === 5) {
    next.bank = {
      holderName: next.legalName || persona.legalName,
      accountNumber: persona.bank.accountNumber,
      accountNumberAgain: persona.bank.accountNumber,
      ifsc: persona.bank.ifsc,
      result: persona.bank.accountNumber
        ? pennyDrop(persona.bank.accountNumber, persona.bank.ifsc, next.legalName || persona.legalName)
        : undefined,
    };
  }
  return next;
}

// Fills every step at once. Used to build the seeded cases.
export function applicationFromPersona(persona: Persona, now: string, upToStep = 5): Application {
  let app = emptyApplication();
  for (let step = 1; step <= upToStep; step++) app = fillStep(app, persona, step, now);
  return app;
}
