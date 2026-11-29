# KYC Desk (demo)

**Try it: https://sreeharis-800.github.io/KYC_RISK_DESK/** (no sign-up; nothing leaves your browser)

A working model of the merchant onboarding (KYC) desk a payment aggregator in India would run. You apply as a merchant, then switch chairs and review your own application as the onboarding agent: check each item against its evidence, read the risk score, and activate products only when every condition passes.

![The landing page](docs/screenshots/landing.jpg)

## What it shows about onboarding and merchant risk

- **Evidence before decisions.** Every review item (PAN, Aadhaar OTP, registry record, each website policy page, the bank account) sits beside its evidence: the values entered, the check result, the document or the captured web page. Approve, Not required, or Reject with a reason the merchant sees.
- **Risk rules as data, written by a risk analyst.** The score comes from [`rules.yaml`](src/config/rules.yaml), which anyone can read and edit live in the app. The design principles are in the file: hard stops only for verified facts with no innocent explanation; one red flag forces a human review, two together reach high risk.
- **A gate, not a judgment call, for activation.** Products switch on only when every item is cleared, the key items are Approved (not just waived), the category codes are set, risk is reviewed with a note, and no hard-stop rule has fired.
- **Signals beyond the form.** The app reads the merchant's website (missing policy pages, restricted wording, product spread) and links merchants that share a bank account, phone, email, address or a near-identical website.

| Evidence beside each decision | Risk score from editable rules | The merchant's approved screen |
|---|---|---|
| ![Evidence for a PAN that does not fit the entity](docs/screenshots/evidence.jpg) | ![Risk tab with a fired rule](docs/screenshots/risk-tab.jpg) | ![Approved screen with active products](docs/screenshots/approved.jpg) |

**Status:** the onboarding flow is complete. The risk rule set is a working draft with five rules so far: two PAN-name checks, two hard stops (a struck-off company or LLP, and a prohibited line of business such as crypto or real-money gaming) and a review flag for restricted wording on the website. See [`rules.yaml`](src/config/rules.yaml) for the reasoning and sources behind each rule and what comes next.

**Everything is synthetic.** No real people, businesses, PAN, Aadhaar, GSTIN, bank accounts or websites, and no real payment company's names, tools or processes. Built from public information only.

**Who built it.** Designed by Sreehari S, a merchant onboarding analyst: the onboarding flow, the review items, the risk rules and the activation gate. The software was written with [Claude Code](https://claude.com/claude-code), an AI coding tool.

## What you can do in it

1. **Apply.** Fill the six-step merchant form. Every step has a "Fill with sample data" button.
2. **Review.** Cross to the agent desk. Each item (PAN, Aadhaar OTP, documents, website pages, bank account) shows its evidence beside Approve, Not required and Reject.
3. **Send back and resubmit.** Reject an item with a reason, cross to the merchant side, fix it, resubmit.
4. **Assess risk.** See the score, the rules that fired, linked merchants and website checks. Edit the rules live.
5. **Activate.** Pass the activation checklist, switch on products, and see the merchant's approved screen and email.

## Run it on your computer

You need [Node.js](https://nodejs.org) (version 20 or newer). Then, in this folder:

```bash
npm install
```

Downloads the libraries the app is built with into a `node_modules` folder. Needed once.

```bash
npm run dev
```

Starts the app and prints a local address (usually http://localhost:5173). Open it in a browser. Press Ctrl+C in the terminal to stop.

```bash
npm test
```

Runs the automated tests for the validators, signals, rules engine, activation gate and case flow.

## Build it for hosting

```bash
npm run build
```

Checks the code and writes the finished site into a `dist` folder: plain HTML, CSS and JavaScript files, under 1 MB.

```bash
npm run preview
```

Serves the `dist` folder locally so you can check the built version before uploading it.

## Host it for free

The `dist` folder is a static site. It needs no server-side code, no database and no keys, and it works from any folder on any host, so any free static host will do. Two common ways:

- **Drag and drop.** Hosts such as Netlify and Cloudflare Pages let you drop the `dist` folder onto a page in your browser and give you a link.
- **GitHub Pages.** Push this repository to GitHub, then publish the contents of `dist` (for example with the `gh-pages` branch, or a GitHub Actions workflow that runs `npm ci && npm run build` and uploads `dist`).

Page addresses use a `#` (for example `/#/agent`), so no special redirect settings are needed.

## Change things without touching code

Everything you are likely to edit is a data file in `src/config/`:

| File | What it holds |
|---|---|
| `rules.yaml` | Risk rules, score bands, restricted keywords. Draft rule set, being written rule by rule. |
| `mcc.json` | Category codes and their risk tier (every tier is a placeholder). |
| `products.yaml` | Products, their eligibility rules and the fee rate. |
| `reject-reasons.json` | The reasons an agent can pick when rejecting. |
| `test-identities.json` | Every test PAN, Aadhaar, GSTIN, registry record and bank account. |
| `personas.json` | The sample merchants. |

The demo websites and sample documents are drawn by `scripts/`. After editing them run `npm run make-assets`.

## More reading

- [docs/HOW_IT_WORKS.md](docs/HOW_IT_WORKS.md): where each piece of logic lives.
- [docs/TEST_DATA.md](docs/TEST_DATA.md): every test value and what it returns.
- [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md): a 90-second walkthrough for a screen recording.
- [docs/DECISIONS.md](docs/DECISIONS.md): choices made where the build spec was silent.
- [kyc-desk-build-spec.md](kyc-desk-build-spec.md): the original build spec.
