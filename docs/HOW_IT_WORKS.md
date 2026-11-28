# How it works

A plain-English tour of the project. The aim is that you can open any file named here and explain it.

## The big picture

```
src/config/   data you can edit (rules, MCCs, products, test identities, personas)
src/logic/    the thinking: small plain functions, no screens
src/storage/  where data is kept in the browser, and the seeded cases
src/pages/    the screens (merchant, agent, risk)
src/ui/       shared pieces of screen: buttons, stamps, document previews
scripts/      draws the demo websites and sample documents
public/       the demo websites and sample documents themselves
```

The screens never decide anything. They call a function in `src/logic/` and draw the answer. So to understand a behaviour, read the logic file, not the page.

## One case, start to finish

A **case** is one merchant application. Its full shape is written down in `src/types.ts`. It holds:

- `app`: everything the merchant entered, plus the result of each simulated check.
- `items`: the status of each review item (Not provided, Submitted, Approved, Not required, Rejected) with its history.
- `customRequests`, `mcc`, `npciMcc`, `riskReview`, `activatedProducts`.
- `emails` and `log`: the generated emails and the activity log.

Every change to a case goes through one function in `src/logic/caseActions.ts`: `submitApplication`, `decideItem`, `sendBack`, `resubmit`, `activate` and so on. Each takes a case and returns a new one, and each writes a line in the activity log. This is the one file that says what can happen to a case.

## Where each piece of logic lives

### Merchant side

| Question | File |
|---|---|
| Is this PAN / GSTIN / CIN / LLPIN / Udyam / IFSC / Aadhaar shaped correctly? | `src/logic/validators.ts` |
| What does the simulated check return for this value? | `src/logic/verifications.ts` (looks the value up in `src/config/test-identities.json`) |
| How alike are two names, 0 to 100? | `src/logic/nameMatch.ts` |
| What must be filled in before leaving each form step? | `src/logic/formRules.ts` |
| What does "Fill with sample data" put in? | `src/logic/application.ts` (reads `src/config/personas.json`) |

Aadhaar: the full number exists only in the form field while the OTP is being checked. What is saved is the last 4 digits and the result. See `AadhaarOtp` in `src/pages/merchant/steps.tsx` and `AadhaarField` in `src/types.ts`.

### Agent desk

| Question | File |
|---|---|
| Which review items does this case have? (depends on the entity type) | `src/logic/items.ts` |
| What happens on Approve, Not required, Reject, Send back, Resubmit? | `src/logic/caseActions.ts` |
| What do the emails say? | `src/logic/emails.ts` |
| What evidence is shown beside each item? | `src/pages/agent/Evidence.tsx` |

### Website capture

| Question | File |
|---|---|
| How is a demo website read, and how are its pages told apart? | `src/logic/capture.ts` |
| Which checks run on a captured site? | `src/logic/websiteChecks.ts` |

The demo cannot visit real websites (there is no server). A demo-site address such as `https://teapot-tales.demo` is matched to the bundled folder `public/demo-sites/teapot-tales/`. The app reads those pages, follows the links between them (up to 15 pages), and decides which page is which from the address, the heading and the text of the links pointing to it. Any other address is kept as a link and marked "Not captured".

Capture sits behind a `CaptureProvider` interface. A real crawler would be one more entry in the `PROVIDERS` list in `capture.ts`.

### Risk

Risk is worked out in four steps, tied together in `src/logic/risk.ts`:

1. **Website checks** (`websiteChecks.ts`): reachable, policy pages, contact details, restricted keywords, product categories, similarity to other merchants' sites.
2. **Signals** (`signals.ts`): the 28 facts about a case. Each line of that file shows how one fact is found. The list of names is in `signalNames.ts`.
3. **Rules** (`rulesEngine.ts`): reads `rules.yaml`, tests each rule's conditions against the signals, adds up the points of the rules that fired, and picks the band.
4. **Linked merchants** (`links.ts`): other cases sharing a bank account, phone, email, address or look-alike website.

Nothing about risk is saved. It is worked out again whenever a case or the rules change. That is why editing a rule on the Rules page re-scores every case at once.

**Rules are data, not code.** A condition is `{ signal, op, value }`. The engine compares; it never runs text as code (there is no `eval`). Allowed operators: `<`, `<=`, `>`, `>=`, `==`, `!=`, `in`, `not_in`.

### The 28 signals

| Signal | Meaning |
|---|---|
| `entity_type` | individual, proprietor, llp, company, partnership |
| `pan_verified` | the PAN check returned "valid" |
| `pan_type_matches_entity` | the 4th letter of the PAN fits the entity type |
| `pan_name_match` | name on PAN against legal name, 0 to 100 |
| `aadhaar_otp_verified` | the Aadhaar OTP check passed (signatory's for a company or LLP) |
| `gstin_provided`, `gstin_active`, `gstin_pan_match` | a GSTIN was given; it is active; characters 3 to 12 equal the PAN |
| `registry_status` | active, struck_off, not_found, or na (no registry for this entity type) |
| `business_age_months` | months since registry incorporation, else GST registration, else Udyam; na if none |
| `signatory_in_registry` | the signatory's name is among the registry's directors or partners; na if no registry |
| `bank_verified` | the penny drop succeeded |
| `bank_name_match` | name at bank against legal name, 0 to 100 |
| `bank_account_shared_count` | other merchants using the same account |
| `website_reachable` | the website was captured |
| `missing_policy_pages` | how many of terms, privacy, refund and contact are missing |
| `contact_details_found` | an email or phone number appears on the site |
| `restricted_keyword_hits` | how many different restricted keywords appear on the site |
| `product_category_count` | section headings on the products page |
| `website_similarity_max` | highest text similarity with any other merchant's site, 0 to 100 |
| `app_only` | an app link was given and no website |
| `mcc_risk_tier` | tier of the agent's MCC, or the merchant's own category until the agent sets one |
| `declared_monthly_volume`, `avg_ticket_size` | rupees, as the merchant declared |
| `requested_international` | the merchant asked for international payments |
| `shared_contact_count` | other merchants with the same phone or email |
| `shared_address_count` | other merchants at the same address |
| `resubmission_count` | times the merchant has resubmitted |

### Activation

`src/logic/activationGate.ts` holds the gate. Products can be activated only when:

1. Every review item is Approved or Not required.
2. Legal name, the products page, the bank account, and at least one of website or app are **Approved** (Not required is not enough).
3. MCC and NPCI MCC are set.
4. Risk reviewed is ticked with a note, and no hard-stop rule has fired.

The same file decides which products are greyed out, using the rules in `src/config/products.yaml`.

### Dashboard

`src/logic/portfolio.ts` counts cases by status, band and MCC tier, lists the most-fired rules, groups linked merchants, and averages the time from submission to decision.

## Where data is kept

- `src/storage/store.ts`: all cases and the rules text live in one object, saved to the browser's **localStorage** after every change.
- `src/storage/files.ts`: files picked from the device are kept in **IndexedDB** (a small database built into the browser).
- `src/storage/seed.ts`: builds the 11 sample cases by replaying real actions, so seeded cases behave exactly like hand-made ones.

"Reset demo data" wipes both and seeds again. Nothing is ever sent to a server.

## Tests

Each `*.test.ts` file in `src/logic/` sits next to the logic it tests. Run them with `npm test`.

| Test file | What it proves |
|---|---|
| `validators.test.ts` | ID formats and name matching |
| `rulesEngine.test.ts` | operators, all/any groups, scoring, bands, hard stop, YAML validation |
| `signals.test.ts` | signals for clean and problem cases, linked merchants, website helpers |
| `activationGate.test.ts` | each of the four gate conditions, and product eligibility |
| `caseFlow.test.ts` | items per entity type, the send-back loop, emails, the seed data, and that no full Aadhaar is ever stored |

The tests score cases against a frozen test copy of the original placeholder rules (`src/logic/fixtures/placeholder-rules.yaml`), not your real `rules.yaml`. So you can change the real rules without breaking a test.
