// Loads the editable data files in this folder and hands them to the app.
// The YAML files are bundled as text and parsed in the browser.

import { parse } from 'yaml';
import rulesYamlText from './rules.yaml?raw';
import productsYamlText from './products.yaml?raw';
import mccJson from './mcc.json';
import rejectReasonsJson from './reject-reasons.json';
import testIdentitiesJson from './test-identities.json';
import personasJson from './personas.json';
import type { EntityType, MccTier, PageKind } from '../types.ts';
import type { ConditionGroup } from '../logic/rulesEngine.ts';

export const DEFAULT_RULES_YAML: string = rulesYamlText;

export interface ProductDef {
  id: string;
  name: string;
  requires_item?: string;
  eligible_when: ConditionGroup;
  reason: string;
}
const productsFile = parse(productsYamlText) as { fee_rate_percent: number; products: ProductDef[] };
export const PRODUCTS: ProductDef[] = productsFile.products;
export const FEE_RATE_PERCENT: number = productsFile.fee_rate_percent ?? 2;

export interface MccEntry {
  code: string;
  description: string;
  risk_tier: MccTier;
}
export const MCC_LIST = mccJson.codes as MccEntry[];
export function findMcc(code: string): MccEntry | undefined {
  return MCC_LIST.find((m) => m.code === code);
}

export interface RejectReason {
  code: string;
  label: string;
}
export const REJECT_REASONS = rejectReasonsJson as RejectReason[];
export function rejectReasonLabel(code: string | undefined): string {
  return REJECT_REASONS.find((r) => r.code === code)?.label ?? code ?? '';
}

export const TEST_IDENTITIES = testIdentitiesJson;

export interface Persona {
  id: string;
  label: string;
  fresh?: boolean;
  entityType: EntityType;
  legalName: string;
  email: string;
  phone: string;
  pan: string;
  aadhaar?: string;
  gstin?: string;
  udyam?: string;
  cin?: string;
  llpin?: string;
  signatory?: { name: string; designation: string; pan: string; aadhaar: string };
  partners?: { name: string; pan: string }[];
  brandName: string;
  websiteUrl?: string;
  appLink?: string;
  links?: Partial<Record<PageKind, string>>;
  description: string;
  category: string;
  monthlyVolume: number;
  avgTicket: number;
  registeredAddress: string;
  operatingAddress: string;
  products: string[];
  bank: { accountNumber: string; ifsc: string };
}
export const PERSONAS = personasJson.personas as Persona[];
export const FRESH_PERSONAS = PERSONAS.filter((p) => p.fresh);
export function findPersona(id: string): Persona | undefined {
  return PERSONAS.find((p) => p.id === id);
}
