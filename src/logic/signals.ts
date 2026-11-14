// Signals: the facts the app works out for every case.
// Rules in rules.yaml may only use these names. Each line below shows how one fact is found.

import { findMcc } from '../config/index.ts';
import type { Case } from '../types.ts';
import { sharesAddress, sharesBankAccount, sharesEmail, sharesPhone } from './links.ts';
import { nameMatch } from './nameMatch.ts';
import type { Signals } from './signalNames.ts';
import { checkGstinMatchesPan, checkPanFitsEntity } from './validators.ts';
import type { WebsiteChecks } from './websiteChecks.ts';

// Whole months between two dates.
function monthsBetween(fromIso: string, to: Date): number {
  const from = new Date(fromIso);
  return Math.max(0, (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth()));
}

export function computeSignals(c: Case, allCases: Case[], checks: WebsiteChecks, today: Date): Signals {
  const app = c.app;
  const others = allCases.filter((other) => other.id !== c.id && other.status !== 'draft');
  const registry = app.entityType === 'company' ? app.cin.result : app.entityType === 'llp' ? app.llpin.result : undefined;
  const hasSignatory = app.entityType === 'company' || app.entityType === 'llp';
  // Whose Aadhaar counts: the signatory's for a company or LLP, otherwise the applicant's.
  const aadhaar = hasSignatory ? app.signatory.aadhaar : app.aadhaar;
  // The oldest official date we know: registry first, then GST, then Udyam.
  const startDate = registry?.incorporatedOn || app.gstin.result?.registeredOn || app.udyam.result?.registeredOn || '';
  // The agent's MCC wins. Until it is set, the merchant's own category is used.
  const mcc = findMcc(c.mcc || app.category);

  return {
    entity_type: app.entityType,

    pan_verified: !!app.pan.result?.valid,
    pan_type_matches_entity: checkPanFitsEntity(app.pan.value, app.entityType).ok,
    pan_name_match: app.pan.result?.found ? nameMatch(app.pan.result.name, app.legalName) : 0,
    aadhaar_otp_verified: !!aadhaar.result?.verified,

    gstin_provided: app.gstin.value !== '',
    gstin_active: !!app.gstin.result?.active,
    gstin_pan_match: app.gstin.value !== '' && checkGstinMatchesPan(app.gstin.value, app.pan.value).ok,

    registry_status: registry ? registry.status : 'na',
    business_age_months: startDate ? monthsBetween(startDate, today) : 'na',
    signatory_in_registry: !hasSignatory || !registry?.found
      ? 'na'
      : registry.people.some((person) => nameMatch(person, app.signatory.name) >= 80),

    bank_verified: !!app.bank.result?.verified,
    bank_name_match: app.bank.result?.verified ? nameMatch(app.bank.result.nameAtBank, app.legalName) : 0,
    bank_account_shared_count: others.filter((other) => sharesBankAccount(c, other)).length,

    website_reachable: checks.reachable,
    missing_policy_pages: checks.policyMissing.length,
    contact_details_found: checks.contactDetailsFound,
    restricted_keyword_hits: checks.restrictedKeywordCount,
    product_category_count: checks.productCategories.length,
    website_similarity_max: checks.similarityMax,
    app_only: app.websiteUrl.trim() === '' && app.appLink.trim() !== '',

    mcc_risk_tier: mcc?.risk_tier ?? 'medium',
    declared_monthly_volume: app.monthlyVolume,
    avg_ticket_size: app.avgTicket,
    requested_international: app.products.includes('international'),

    shared_contact_count: others.filter((other) => sharesPhone(c, other) || sharesEmail(c, other)).length,
    shared_address_count: others.filter((other) => sharesAddress(c, other)).length,
    resubmission_count: c.resubmissionCount,
  };
}
