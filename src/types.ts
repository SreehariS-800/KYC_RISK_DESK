// The shape of every piece of data in the demo.
// Nothing here does any work; it only describes what a "case" looks like.

export type EntityType = 'individual' | 'proprietor' | 'llp' | 'company' | 'partnership';
export type ItemStatus = 'not_provided' | 'submitted' | 'approved' | 'not_required' | 'rejected';
export type CaseStatus = 'draft' | 'submitted' | 'action_required' | 'resubmitted' | 'activated' | 'rejected';
export type Actor = 'merchant' | 'agent' | 'system';
export type RiskBand = 'low' | 'medium' | 'high';
export type MccTier = 'low' | 'medium' | 'high' | 'restricted';

// ---------- Results of the simulated checks ----------

export interface PanResult {
  found: boolean;
  valid: boolean;
  name: string;
  message: string;
}
export interface AadhaarResult {
  verified: boolean;
  name: string;
  message: string;
}
export interface GstinResult {
  found: boolean;
  active: boolean;
  legalName: string;
  tradeName: string;
  status: string;
  registeredOn: string;
  address: string;
  message: string;
}
export interface UdyamResult {
  found: boolean;
  name: string;
  enterpriseType: string;
  registeredOn: string;
  message: string;
}
export interface RegistryResult {
  found: boolean;
  status: 'active' | 'struck_off' | 'not_found';
  name: string;
  incorporatedOn: string;
  authorisedCapital: number;
  paidUpCapital: number;
  people: string[]; // directors (company) or partners (LLP)
  address: string;
  listed: boolean;
  message: string;
}
export interface BankResult {
  verified: boolean;
  nameAtBank: string;
  nameMatch: number; // 0 to 100
  bankName: string;
  message: string;
}

// ---------- The merchant's application ----------

export interface IdField<R> {
  value: string;
  result?: R;
}
// Aadhaar: the full number is never stored. Only the last 4 digits.
export interface AadhaarField {
  last4: string;
  result?: AadhaarResult;
}
export interface Signatory {
  name: string;
  designation: string;
  pan: IdField<PanResult>;
  aadhaar: AadhaarField;
}
export interface Partner {
  name: string;
  pan: IdField<PanResult>;
}

export type DocSlot = 'business_proof' | 'llp_deed' | 'moa' | 'aoa' | 'partnership_deed' | 'iec' | 'other';
export interface DocRef {
  id: string;
  name: string;
  source: 'sample' | 'upload'; // sample = bundled file; upload = stored in IndexedDB under id
  url?: string; // path of the bundled sample file
  mime: string;
  addedAt: string;
}

export type PageKind = 'products' | 'terms' | 'privacy' | 'pricing' | 'shipping' | 'refund' | 'contact';
export const PAGE_KINDS: PageKind[] = ['products', 'terms', 'privacy', 'pricing', 'shipping', 'refund', 'contact'];

export interface PageSnapshot {
  url: string; // address shown to people, e.g. https://teapot-tales.demo/terms.html
  openUrl: string; // where the bundled page really lives, so it can be opened
  kind: PageKind | 'home' | 'other';
  title: string;
  heading: string; // the main heading of the page
  headings: string[]; // section headings on the page
  excerpt: string;
  text: string;
  capturedAt: string;
}
export interface Capture {
  status: 'captured' | 'not_captured' | 'unreachable';
  note: string;
  pages: PageSnapshot[];
  capturedAt: string;
}

export interface Application {
  entityType: EntityType;
  legalName: string;
  email: string;
  phone: string;
  pan: IdField<PanResult>;
  aadhaar: AadhaarField; // individual, proprietor, or the authorised partner of a firm
  gstin: IdField<GstinResult>;
  udyam: IdField<UdyamResult>;
  cin: IdField<RegistryResult>;
  llpin: IdField<RegistryResult>;
  signatory: Signatory; // LLP and company
  partners: Partner[]; // partnership firm
  docs: Record<DocSlot, DocRef[]>;
  brandName: string;
  websiteUrl: string;
  appLink: string;
  links: Record<PageKind, string>;
  capture?: Capture;
  description: string;
  category: string; // an MCC code the merchant thinks fits
  monthlyVolume: number;
  avgTicket: number;
  registeredAddress: string;
  operatingAddress: string;
  products: string[];
  bank: {
    holderName: string;
    accountNumber: string;
    accountNumberAgain: string;
    ifsc: string;
    result?: BankResult;
  };
}

// ---------- The case the agent works on ----------

export interface ItemHistory {
  at: string;
  actor: Actor;
  status: ItemStatus;
  note?: string;
}
export interface ItemState {
  status: ItemStatus;
  reasonCode?: string;
  note?: string;
  fixed?: boolean; // the merchant says a rejected item is fixed and ready to go back
  history: ItemHistory[];
}
export interface CustomRequest {
  id: string;
  message: string;
  raisedAt: string;
  reply?: { text: string; link: string; doc?: DocRef; at: string };
}
export interface Email {
  id: string;
  at: string;
  kind: 'submitted' | 'action_required' | 'activated' | 'rejected';
  subject: string;
  body: string;
}
export interface LogEntry {
  at: string;
  actor: Actor;
  text: string;
}
export interface Case {
  id: string;
  createdAt: string;
  submittedAt?: string;
  decidedAt?: string;
  status: CaseStatus;
  app: Application;
  items: Record<string, ItemState>;
  customRequests: CustomRequest[];
  mcc: string;
  npciMcc: string;
  riskReview: { reviewed: boolean; note: string };
  activatedProducts: string[];
  rejection?: { reasonCode: string; note: string };
  emails: Email[];
  log: LogEntry[];
  resubmissionCount: number;
  formStep: number; // where the merchant is in the form (drafts only)
}
