// Checks run on a captured website:
// reachable, policy pages present or missing, contact details, restricted wording,
// number of product categories, and how similar the text is to other merchants' sites.

import type { Case, PageKind } from '../types.ts';
import { POLICY_PAGES } from './items.ts';

export interface WebsiteChecks {
  hasWebsite: boolean;
  captured: boolean; // false for "Not captured" addresses: the checks below could not really run
  reachable: boolean;
  policyPresent: PageKind[];
  policyMissing: PageKind[];
  contactDetailsFound: boolean;
  restrictedHits: { keyword: string; pageUrl: string }[];
  restrictedKeywordCount: number; // how many different restricted keywords were found
  productCategories: string[];
  similar: { caseId: string; name: string; percent: number }[]; // other merchants' sites, most similar first
  similarityMax: number;
}

// The text that makes a site what it is: home, products and other pages.
// Policy and contact pages are left out because they read alike on most shops.
export function siteText(c: Case): string {
  const pages = c.app.capture?.pages ?? [];
  return pages
    .filter((p) => p.kind === 'home' || p.kind === 'products' || p.kind === 'other')
    .map((p) => p.text)
    .join(' ');
}

// Breaks text into overlapping runs of three words ("shingles").
function shingles(text: string): Set<string> {
  const words = text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const set = new Set<string>();
  for (let i = 0; i + 2 < words.length; i++) set.add(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
  return set;
}

// Similarity of two texts from 0 to 100: shared three-word runs / all three-word runs.
export function textSimilarity(a: string, b: string): number {
  const setA = shingles(a);
  const setB = shingles(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const s of setA) if (setB.has(s)) shared++;
  return Math.round((shared / (setA.size + setB.size - shared)) * 100);
}

const EMAIL = /[a-z0-9._-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE = /(\+91[\s-]?)?[6-9][0-9]{4}[\s-]?[0-9]{5}/;

export function runWebsiteChecks(c: Case, allCases: Case[], restrictedKeywords: string[]): WebsiteChecks {
  const app = c.app;
  const capture = app.capture;
  const captured = capture?.status === 'captured';
  const pages = captured ? capture.pages : [];

  // A policy page counts as present when the capture found it.
  // For sites that could not be captured we can only go by the links the merchant gave.
  const present = (kind: PageKind) => (captured ? pages.some((p) => p.kind === kind) : app.links[kind].trim() !== '');
  const policyPresent = POLICY_PAGES.filter(present);
  const policyMissing = POLICY_PAGES.filter((kind) => !present(kind));

  const restrictedHits: { keyword: string; pageUrl: string }[] = [];
  for (const keyword of restrictedKeywords) {
    for (const page of pages) {
      if (page.text.toLowerCase().includes(keyword.toLowerCase())) restrictedHits.push({ keyword, pageUrl: page.url });
    }
  }

  const productCategories = pages.filter((p) => p.kind === 'products').flatMap((p) => p.headings);

  const mine = siteText(c);
  const similar = allCases
    .filter((other) => other.id !== c.id && other.status !== 'draft' && other.app.capture?.status === 'captured')
    .map((other) => ({ caseId: other.id, name: other.app.brandName || other.app.legalName, percent: textSimilarity(mine, siteText(other)) }))
    .sort((a, b) => b.percent - a.percent);

  return {
    hasWebsite: app.websiteUrl.trim() !== '',
    captured,
    reachable: captured,
    policyPresent,
    policyMissing,
    contactDetailsFound: pages.some((p) => EMAIL.test(p.text) || PHONE.test(p.text)),
    restrictedHits,
    restrictedKeywordCount: new Set(restrictedHits.map((h) => h.keyword)).size,
    productCategories,
    similar,
    similarityMax: similar[0]?.percent ?? 0,
  };
}
