// Review items.
// A case is reviewed one item at a time (PAN, Aadhaar, each document, each web page, bank...).
// This file works out which items a case has. The list depends on the entity type.

import type { Application, Case, DocSlot, EntityType, PageKind } from '../types.ts';

export type ItemTab = 'identity' | 'website' | 'business' | 'bank' | 'other';

export interface ItemDef {
  key: string;
  label: string;
  tab: ItemTab; // which tab of the agent's case page shows it
  optional: boolean; // optional items can be waved through as "Not required" in one click
  provided: boolean; // has the merchant given anything for this item?
  agentOnly: boolean; // true for items the agent fills in (MCC). The merchant cannot fix these.
  step: number; // which step of the merchant form holds it (0 = none)
}

export const ENTITY_LABEL: Record<EntityType, string> = {
  individual: 'Individual',
  proprietor: 'Sole proprietor',
  llp: 'LLP',
  company: 'Private / Public Ltd',
  partnership: 'Partnership firm',
};

export const PAGE_LABEL: Record<PageKind, string> = {
  products: 'Products / services page',
  terms: 'Terms and conditions page',
  privacy: 'Privacy policy page',
  pricing: 'Pricing page',
  shipping: 'Shipping / delivery page',
  refund: 'Refund / cancellation page',
  contact: 'Contact us page',
};

// Pages that count as "policy pages" for the missing_policy_pages signal.
export const POLICY_PAGES: PageKind[] = ['terms', 'privacy', 'refund', 'contact'];

export const DOC_LABEL: Record<DocSlot, string> = {
  business_proof: 'Business proof document',
  llp_deed: 'LLP deed',
  moa: 'Memorandum of Association (MOA)',
  aoa: 'Articles of Association (AOA)',
  partnership_deed: 'Partnership deed',
  iec: 'Import Export Code (IEC) certificate',
  other: 'Other documents',
};

const hasDoc = (app: Application, slot: DocSlot) => (app.docs[slot] ?? []).length > 0;
const hasText = (value: string | undefined) => !!value && value.trim().length > 0;

function signatoryProvided(app: Application): boolean {
  const s = app.signatory;
  return hasText(s.name) && hasText(s.pan.value);
}

// The identity items each entity type must provide (section 5 of the spec).
function identityItems(app: Application): ItemDef[] {
  const item = (key: string, label: string, provided: boolean, optional = false): ItemDef => ({
    key, label, tab: 'identity', optional, provided, agentOnly: false, step: 2,
  });
  const pan = (label: string) => item('pan', label, hasText(app.pan.value));
  const aadhaar = (label: string) => item('aadhaar', label, hasText(app.aadhaar.last4));
  const gstinOptional = item('gstin', 'GSTIN', hasText(app.gstin.value), true);
  const signatory = item('signatory', 'Authorised signatory', signatoryProvided(app));

  switch (app.entityType) {
    case 'individual':
      return [pan('PAN'), aadhaar('Aadhaar OTP')];
    case 'proprietor':
      return [
        pan('Proprietor PAN'),
        aadhaar('Proprietor Aadhaar OTP'),
        item(
          'business_proof',
          'Business proof (GSTIN, Udyam or document)',
          hasText(app.gstin.value) || hasText(app.udyam.value) || hasDoc(app, 'business_proof'),
        ),
      ];
    case 'llp':
      return [
        item('llpin', 'LLPIN and registry record', hasText(app.llpin.value)),
        pan('LLP PAN'),
        item('doc_llp_deed', DOC_LABEL.llp_deed, hasDoc(app, 'llp_deed')),
        gstinOptional,
        item('udyam', 'Udyam registration', hasText(app.udyam.value), true),
        signatory,
      ];
    case 'company':
      return [
        item('cin', 'CIN and registry record', hasText(app.cin.value)),
        pan('Company PAN'),
        item('doc_moa', DOC_LABEL.moa, hasDoc(app, 'moa')),
        item('doc_aoa', DOC_LABEL.aoa, hasDoc(app, 'aoa')),
        gstinOptional,
        signatory,
      ];
    case 'partnership':
      return [
        pan('Firm PAN'),
        item('doc_partnership_deed', DOC_LABEL.partnership_deed, hasDoc(app, 'partnership_deed')),
        item(
          'partners',
          'Partners (name and PAN of each)',
          app.partners.filter((p) => hasText(p.name) && hasText(p.pan.value)).length >= 2,
        ),
        aadhaar('Authorised partner Aadhaar OTP'),
        gstinOptional,
      ];
  }
}

// The full list of review items for one case, in display order.
export function listItems(c: Case): ItemDef[] {
  const app = c.app;
  const items: ItemDef[] = [];

  items.push({ key: 'legal_name', label: 'Legal name', tab: 'identity', optional: false, provided: hasText(app.legalName), agentOnly: false, step: 1 });
  items.push(...identityItems(app));
  if (app.products.includes('international')) {
    items.push({ key: 'iec', label: DOC_LABEL.iec, tab: 'identity', optional: false, provided: hasDoc(app, 'iec'), agentOnly: false, step: 4 });
  }
  items.push({ key: 'other_docs', label: DOC_LABEL.other, tab: 'identity', optional: true, provided: hasDoc(app, 'other'), agentOnly: false, step: 2 });

  const web = (key: string, label: string, provided: boolean, optional: boolean): ItemDef => ({
    key, label, tab: 'website', optional, provided, agentOnly: false, step: 3,
  });
  items.push(web('website', 'Website', hasText(app.websiteUrl), true));
  items.push(web('app', 'App', hasText(app.appLink), true));
  items.push(web('page_products', PAGE_LABEL.products, hasText(app.links.products), false));
  items.push(web('page_terms', PAGE_LABEL.terms, hasText(app.links.terms), false));
  items.push(web('page_privacy', PAGE_LABEL.privacy, hasText(app.links.privacy), false));
  items.push(web('page_refund', PAGE_LABEL.refund, hasText(app.links.refund), false));
  items.push(web('page_contact', PAGE_LABEL.contact, hasText(app.links.contact), false));
  items.push(web('page_pricing', PAGE_LABEL.pricing, hasText(app.links.pricing), true));
  items.push(web('page_shipping', PAGE_LABEL.shipping, hasText(app.links.shipping), true));

  items.push({ key: 'mcc', label: 'MCC and NPCI MCC', tab: 'business', optional: false, provided: true, agentOnly: true, step: 0 });
  items.push({ key: 'business_model', label: 'Business model', tab: 'business', optional: false, provided: hasText(app.description), agentOnly: false, step: 4 });
  items.push({ key: 'address', label: 'Registered and operating address', tab: 'business', optional: false, provided: hasText(app.registeredAddress), agentOnly: false, step: 4 });

  items.push({
    key: 'bank', label: 'Bank account', tab: 'bank', optional: false,
    provided: hasText(app.bank.accountNumber) && hasText(app.bank.ifsc), agentOnly: false, step: 5,
  });

  // Each custom request raised by the agent is its own item.
  for (const request of c.customRequests) {
    items.push({
      key: `custom_${request.id}`,
      label: `Request: ${request.message.length > 60 ? request.message.slice(0, 57) + '...' : request.message}`,
      tab: 'other', optional: false, provided: !!request.reply, agentOnly: false, step: 0,
    });
  }
  return items;
}

export const ITEM_STATUS_LABEL = {
  not_provided: 'Not provided',
  submitted: 'Submitted',
  approved: 'Approved',
  not_required: 'Not required',
  rejected: 'Rejected',
} as const;

export const CASE_STATUS_LABEL = {
  draft: 'Draft',
  submitted: 'Submitted',
  action_required: 'Action required',
  resubmitted: 'Resubmitted',
  activated: 'Activated',
  rejected: 'Rejected',
} as const;
