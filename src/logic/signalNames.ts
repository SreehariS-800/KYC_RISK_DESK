// The full list of signal names. Rules may only use these.
// What each one means is worked out in signals.ts.

export const SIGNAL_NAMES = [
  'entity_type',
  'pan_verified',
  'pan_type_matches_entity',
  'pan_name_match',
  'aadhaar_otp_verified',
  'gstin_provided',
  'gstin_active',
  'gstin_pan_match',
  'registry_status',
  'business_age_months',
  'signatory_in_registry',
  'bank_verified',
  'bank_name_match',
  'bank_account_shared_count',
  'website_reachable',
  'missing_policy_pages',
  'contact_details_found',
  'restricted_keyword_hits',
  'product_category_count',
  'website_similarity_max',
  'app_only',
  'mcc_risk_tier',
  'declared_monthly_volume',
  'avg_ticket_size',
  'requested_international',
  'shared_contact_count',
  'shared_address_count',
  'resubmission_count',
] as const;

export type SignalName = (typeof SIGNAL_NAMES)[number];
export type SignalValue = string | number | boolean;
export type Signals = Record<SignalName, SignalValue>;
