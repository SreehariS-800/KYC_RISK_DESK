# KYC Desk (demo): build spec for Claude Code

Read this whole file before writing any code. Then build it phase by phase (section 13).

## 1. What this is and why

A demo of the merchant onboarding (KYC) desk that a small or new payment aggregator (PA) in India would use.

The owner is a merchant-onboarding analyst, not a developer. He will show it on LinkedIn (screen recording, code on GitHub, optionally a free static link) to show that he understands onboarding and merchant risk end to end. It is a portfolio piece. It will never be sold or used with real merchants.

One person plays both sides in one browser:

1. Fills in the merchant application.
2. Is sent across to the agent desk (the back-office side) to review it.
3. Activates products, then is sent back to see the merchant's approved screen and email.

## 2. Hard rules

- **Everything is synthetic.** No real people, businesses, PAN, Aadhaar, GSTIN, bank accounts or websites.
- **No backend.** No server, no database server, no paid service, no API keys, no external API calls, no analytics. All data stays in the viewer's browser. The app must build to static files that run with `npm run dev` or from any free static host.
- **No real companies.** No real PA, bank, card-network or merchant names or logos. Do not imitate any real company's internal tool or process. Use only public document formats and generic industry wording.
- **Permanent banner on every screen:** "Demo. Synthetic data only. Do not enter real PAN, Aadhaar or bank details. Nothing leaves your browser."
- **Aadhaar:** never store a full number. Keep the last 4 digits only.
- **Imperfections are fine.** A working end-to-end flow matters more than polish on any one screen.

## 3. Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| Browser-only demo, data in the browser | No setup, free to host, nothing to break. Crawl, email and ID checks are simulated. | **Picked by the owner** |
| App with a backend on the owner's laptop | Real crawl and screenshots, but no shareable link and more to install. | Not picked |
| Fully hosted app with a database | Real multi-user flow, but needs several accounts and strangers could enter real data. | Not picked |

## 4. Stack (builder's call unless blocked)

- React + Vite + TypeScript + Tailwind. Hash-based routing so static hosting works.
- Records in localStorage; uploaded files in IndexedDB. Bundle all fonts and libraries (no CDNs).
- Vitest for tests.
- Keep business logic out of components. Put it in `src/logic/` as small plain functions with comments in simple English: validators, simulated verifications, activation gate, signals, rules engine. The owner must be able to open these files and explain them.
- Keep everything the owner may want to edit in `src/config/` as data files: `rules.yaml`, `mcc.json`, `products.yaml`, `reject-reasons.json`, `test-identities.json`, `personas.json`.

## 5. Entity types and what each must provide

Each line below is a separate **review item** on the agent side.

| Entity | Items |
|---|---|
| Individual | PAN; Aadhaar OTP |
| Sole proprietor | Proprietor PAN; proprietor Aadhaar OTP; business proof (at least one of GSTIN, Udyam, or other document upload) |
| LLP | LLPIN with registry fetch; LLP PAN; LLP deed upload; GSTIN (optional); Udyam (optional); authorised signatory (name, designation, PAN, Aadhaar OTP) |
| Private / Public Ltd | CIN with registry fetch; company PAN; MOA upload; AOA upload; GSTIN (optional); authorised signatory (name, designation, PAN, Aadhaar OTP) |
| Partnership firm | Firm PAN; partnership deed upload; every partner's name and PAN (minimum 2 partners); Aadhaar OTP of the authorised partner; GSTIN (optional) |

Every entity type also gets an "Other documents" upload slot.

### Simulated verifications

All checks run in the browser against `test-identities.json`. Each test identity has a value and a scripted result (verified, name returned, status, dates, directors or partners, registered address). A value not in the file returns "Not found in demo data".

Format checks are real:

- PAN: `AAAAA9999A`. 4th letter must fit the entity: P for individual and proprietor, C for company, F for LLP and partnership.
- GSTIN: 15 characters; characters 3 to 12 must equal the PAN.
- CIN: `[LU]` + 5 digits + 2 letters + 4 digits + 3 letters + 6 digits.
- LLPIN: `AAA-1234`. Udyam: `UDYAM-XX-00-0000000`. IFSC: 4 letters + `0` + 6 characters.
- Aadhaar: 12 digits. Demo numbers begin with `0000` so they are obviously fake. The OTP is shown on screen ("Demo OTP: 123456"). One test number must fail.

Uploads: offer "Use sample document" (bundled files watermarked SAMPLE) as the main option. A file picked from the device is allowed and stays in IndexedDB.

## 6. Merchant side

A step-by-step form with a "Fill with sample data" button on every step (choose a persona from `personas.json`).

1. **Business type and basics:** entity type, legal name, contact email and phone.
2. **Identity and documents:** changes with the entity type (section 5).
3. **Website and app:** merchant or brand name; website URL; app link (optional); links for products/services, terms and conditions, privacy policy, pricing, shipping/delivery, refund/cancellation, contact us.
4. **Business details:** what they sell and to whom, business category, expected monthly volume, average ticket size, registered address, operating address, products wanted.
5. **Bank account:** account holder name (prefilled with the legal name from PAN or documents), account number (entered twice), IFSC. A simulated penny-drop returns the name at the bank and a name-match percentage. Use invented bank codes only.
6. **Review and submit.**

After submit, show "Application submitted", the acknowledgement email, and a large button: **"Now check the agent side →"** which opens this case on the agent desk.

**Merchant dashboard** (after submission): status tracker, items needing action with the agent's reason and a fix-and-resubmit control, messages from the agent, an inbox of emails, and once activated an **Approved** screen listing the activated products.

## 7. Agent desk

**Queue:** table of cases with status, entity type, risk band, submitted date; filters and search.

**Case page** with tabs: Overview, Identity and documents, Website and app, Business, Bank, Risk, Activation, Activity log.

Every review item shows the evidence (values entered, simulated check result, document preview or website snapshot) beside three buttons:

- **Approve**
- **Not required**
- **Reject**: needs a reason from `reject-reasons.json` plus a note. The merchant sees both.

Item statuses: Not provided, Submitted, Approved, Not required, Rejected. A rejected item the merchant fixes becomes Submitted again, with history kept. Add a button to mark all empty optional items as Not required.

**Business tab:** the agent picks the MCC and the NPCI MCC from `mcc.json` (NPCI MCC defaults to the same code and can be changed), reviews the business model, and reviews the address. Each is a review item.

**Others:** the agent can raise a custom request with a free-text message to the merchant (for example "Add a contact number to your website"). It appears on the merchant dashboard, the merchant replies with text, a link or a file, and it returns as a Submitted item.

**Case actions:**

- **Send back to merchant:** available when any item is Rejected or a custom request is open. Case becomes Action required and an email lists the items and reasons.
- **Reject application:** final, with a reason.
- **"See the merchant side →"** button after any action that changes what the merchant sees.

Case statuses: Draft, Submitted, Action required, Resubmitted, Activated, Rejected.

**Activity log:** every action with time and actor.

**Emails** are never sent. Generate them (submitted, action required, activated, rejected) and show them in the merchant inbox.

## 8. Website capture (simulated crawl)

- Bundle 6 to 8 small fake merchant websites as static pages under `public/demo-sites/<slug>/`, each with several pages. Include a clean store, one with missing policy pages, one mixed-catalogue store selling unrelated product types, one with restricted-category wording, and two near-identical sites under different names.
- When a merchant enters a demo-site URL, the app fetches the pages (same origin), follows internal links (up to 15 pages), works out which page is which from link text, URL and headings, and prefills the link fields for the merchant to confirm.
- For each page store a snapshot: URL, title, text excerpt, time captured. Show it to the agent as a scaled preview with a "Captured on" stamp and a re-capture button.
- Website checks: reachable, policy pages present or missing, contact details found, restricted keywords found (list lives in `rules.yaml`), number of product categories, text similarity against every other merchant's site.
- For any other URL: keep the link, mark it "Not captured: live crawling is off in the demo", and let the agent open it in a new tab.
- Put capture behind a `CaptureProvider` interface so a real crawler could be added later. Do not build one.

## 9. Risk

### Signals

The app computes these facts for every case. Rules may only use these names.

| Signal | Type |
|---|---|
| `entity_type` | individual, proprietor, llp, company, partnership |
| `pan_verified` | true/false |
| `pan_type_matches_entity` | true/false |
| `pan_name_match` | 0 to 100 |
| `aadhaar_otp_verified` | true/false |
| `gstin_provided`, `gstin_active`, `gstin_pan_match` | true/false |
| `registry_status` | active, struck_off, not_found, na |
| `business_age_months` | number, or na |
| `signatory_in_registry` | true/false/na |
| `bank_verified` | true/false |
| `bank_name_match` | 0 to 100 |
| `bank_account_shared_count` | number of other merchants using the same account |
| `website_reachable` | true/false |
| `missing_policy_pages` | number |
| `contact_details_found` | true/false |
| `restricted_keyword_hits` | number |
| `product_category_count` | number |
| `website_similarity_max` | 0 to 100 |
| `app_only` | true/false |
| `mcc_risk_tier` | low, medium, high, restricted |
| `declared_monthly_volume` | rupees |
| `avg_ticket_size` | rupees |
| `requested_international` | true/false |
| `shared_contact_count` | other merchants with the same phone or email |
| `shared_address_count` | other merchants at the same address |
| `resubmission_count` | number |

### Rules file

`src/config/rules.yaml`. The owner will write the real rules himself. Ship 5 rules clearly named "PLACEHOLDER".

```yaml
bands:
  medium: 30   # score 30 to 59
  high: 60     # score 60 and above; below 30 is low
restricted_keywords: [placeholder1, placeholder2]
rules:
  - id: R001
    name: PLACEHOLDER bank name mismatch
    category: bank
    enabled: true
    when:
      all:            # or "any"
        - { signal: bank_name_match, op: "<", value: 70 }
    points: 25
    hard_stop: false
    flag: "Name at bank does not match the legal name"
    suggested_action: "Ask for a bank letter or cancelled cheque"
```

Allowed `op` values: `<`, `<=`, `>`, `>=`, `==`, `!=`, `in`, `not_in`. Evaluate conditions as data. Never use `eval`.

Score = sum of points of fired rules. Band comes from `bands`. A fired `hard_stop` rule blocks activation.

### Risk tab (per case)

Score and band, fired rules with points and suggested action, full signals table, website checks, linked merchants (shared bank account, phone, email, address, or similar website), and:

- **Expected revenue:** declared monthly volume, average ticket, implied number of transactions, and the PA's estimated monthly fee income (volume × a rate set in config, default 2%).
- **Registry snapshot** (LLP and companies): status, incorporation date, authorised and paid-up capital, directors or partners, registered address, listed yes/no. All simulated.
- **Risk reviewed** checkbox with a mandatory note.

### Rules page

List of rules with on/off switches, a YAML editor with validation, live re-scoring of all cases, import, export, reset to default.

### Portfolio dashboard

Cases by status, by risk band and by MCC risk tier; most-fired rules; linked-merchant groups; average time from submission to decision.

## 10. Activation

The Activation tab shows a checklist with a tick or cross for each condition, and names what is blocking.

Products can be activated only when all of these are true:

1. No review item is Not provided, Submitted or Rejected. Every item is Approved or Not required.
2. These are **Approved** (Not required is not enough): legal name, products/services page, bank account, and at least one of website or application.
3. MCC and NPCI MCC are set.
4. Risk reviewed is ticked with a note, and no hard-stop rule has fired.

Products, defined in `products.yaml` with placeholder eligibility rules the owner can edit: UPI, Cards, Netbanking, Wallets, Payment Links, Subscriptions, Payouts, International payments. International needs an extra IEC document item, shown only when the merchant asks for it. Show ineligible products greyed out with the reason. Products the merchant asked for are pre-ticked.

On **Activate**: case becomes Activated, the activation email appears in the merchant inbox, the merchant dashboard switches to the Approved screen, and the agent sees **"See the merchant side →"**.

## 11. Shell and seed data

- **Landing page:** what the demo is, "Start as a merchant", "Open the agent desk", "Open a sample case".
- **Top bar:** switch between Merchant, Agent desk and Risk dashboard; "Reset demo data".
- **Seed 10 to 12 cases** across all five entity types and all case statuses: a clean low-risk case, a bank name mismatch, missing policy pages, a mixed-catalogue store, a PAN that does not fit the entity type, a struck-off company, restricted keywords, and the two near-identical websites sharing a phone number.
- All names must be plainly fictional.

## 12. Documents to write for the owner

- `README.md`: how to run, build, and host on a free static host.
- `docs/HOW_IT_WORKS.md`: plain-English tour of where each piece of logic lives.
- `docs/TEST_DATA.md`: every test value and what it returns.
- `docs/DEMO_SCRIPT.md`: a 90-second walkthrough for the screen recording.
- `docs/DECISIONS.md`: every choice you made that this spec did not cover.

## 13. Build order

1. Scaffold, config files, data model, browser storage, seed data, landing page, top bar.
2. Merchant form for all five entity types, simulated verifications, merchant dashboard.
3. Agent desk: queue, case page, item decisions, custom requests, send-back and resubmit loop, emails, activity log.
4. Demo websites, capture, website checks.
5. Signals, rules engine, risk tab, linked merchants, rules page, portfolio dashboard.
6. Activation gate, products, approved screen, the hand-off buttons between the two sides.
7. Tests for validators, gate, signals and rules engine; documents; static build check.

After each phase: run the app, run the tests, commit, and tell the owner in three plain lines what now works. Do not stop to ask questions unless you are blocked. Pick the simpler option and record it in `docs/DECISIONS.md`.

## 14. Done means

A new visitor can, without typing any real data: start as a merchant, fill a persona, submit, cross to the agent desk, reject one item with a reason, cross back and resubmit it, approve everything, see the risk score and fired rules, tick risk reviewed, activate products, and cross back to see the Approved screen and the activation email. Then reset the demo.

## 15. Left to you

Visual design, component structure, library choices, exact wording, persona and demo-site content, and the MCC list (use well-known public codes; mark every risk tier as a placeholder for the owner to check).
