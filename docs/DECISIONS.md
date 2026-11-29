# Decisions

Choices made where the build spec was silent. Where two options were open, the simpler one was picked. Each entry says what was chosen and why, so you can change it knowingly.

## Project and tooling

1. **Location.** The app lives in the `kyc_deck` folder, next to the spec, as its own git repository.
2. **Libraries.** React, Vite, TypeScript, Tailwind and Vitest as the spec asked. Two additions: `yaml` (reads the YAML config files) and `react-router-dom` (page addresses). The typeface is Schibsted Grotesk, bundled with the app. No state-management library: `src/storage/store.ts` is about 90 lines.
3. **One JavaScript file.** The build produces a single 520 KB script (158 KB compressed) and Vite prints a size warning. It was left as one file because splitting adds complexity for no visible gain in a demo.
4. **Demo websites and sample documents are generated.** `scripts/make-demo-assets.mjs` draws them into `public/`. The output is committed, so the script only needs running after you edit it.
5. **Tests run on the logic, not the screens.** There is no click-through browser test in the repository. The full journey was checked by hand in a browser during the build. Reading pages over the network (`capture.ts`) is not unit-tested; the page-sorting logic inside it is.
6. **Git identity.** This machine had no global git name and email, so the ones from the earlier portfolio project were set for this repository only.

## Merchant form

7. **Format must be right; a failed check does not block.** To leave a step the merchant must enter IDs in the right format and run each check. If a check fails (PAN not found, Aadhaar fails, penny drop fails), they can still continue. The agent sees the failure and decides. This keeps the "failing" test values usable in a demo.
8. **PAN and GSTIN mismatches warn, they do not block.** The spec lists "4th letter must fit the entity" and "GSTIN must contain the PAN" as format checks, but it also asks for a seeded case with a PAN that does not fit, and for the signals `pan_type_matches_entity` and `gstin_pan_match`. Those could never be false if the form blocked. So the form shows a warning and the agent sees a red cross.
9. **Aadhaar accepts only numbers starting with 0000.** The spec says demo numbers begin with 0000. The form enforces it, so a real number cannot be entered by mistake. The full number is held only in the form field during the OTP check; the last 4 digits and the result are what is saved. A test proves no full number reaches storage.
10. **Sole proprietor: legal name is the person's name.** The shop name goes in "Merchant or brand name" on the website step. This makes the PAN and bank name matches meaningful.
11. **Partnership: one Aadhaar OTP, for the authorised partner.** The form does not ask which listed partner it is.
12. **Uploads accept images and PDF.** Images get a thumbnail; other files show as a labelled tile that opens in a new tab.
13. **"Fill with sample data" also runs the checks**, including the Aadhaar OTP, so a visitor can complete the form without typing. Doing it by hand still works.
14. **Sample merchants are separate from the seeded cases.** If the form's sample merchants were also on the agent desk, every fresh application would be "linked" to its own twin. So five personas are for the form and eleven for the seed.

## Review items

15. **Legal name is its own review item.** The activation gate requires it to be Approved, so it needs a status.
16. **Which items are optional.** GSTIN and Udyam where the spec says optional, Website, App, Pricing page, Shipping page, Other documents. "Mark empty optional items Not required" touches only these. Terms, privacy, refund and contact pages are not optional: the agent must decide each one.
17. **MCC is an agent-only item.** It has only an Approve button, enabled once both codes are chosen. The merchant cannot fix it, so it cannot be rejected.
18. **Decisions are open only while the case is with the agent** (Submitted or Resubmitted). In Action required the buttons are hidden until the merchant resubmits.
19. **Fixing is done per form step.** "Fix this" opens the form step that holds the rejected item. "Save fix" marks every rejected item on that step as fixed. Resubmit unlocks when every rejected item is fixed and every request is answered.
20. **A rejected custom request** is fixed by replying again.
21. **"Approve all submitted items" button on each tab.** Not in the spec. Added because approving twenty items one by one does not fit a 90-second recording. It only touches items waiting as Submitted.

## Website capture

22. **Demo websites use made-up `.demo` addresses.** `https://teapot-tales.demo` is matched to the bundled folder `public/demo-sites/teapot-tales/`. An address containing `/demo-sites/<name>/` works too. This reads better on screen than a long local path.
23. **The snapshot preview shows the bundled page in a small frame**, with the stored title, text excerpt and "Captured" time. Because the bundled pages never change, the frame is a faithful picture of what was captured.
24. **Page kinds are decided from the address, the main heading and link text.** The page title is not used, because it usually repeats the shop's name.
25. **Policy pages are terms, privacy, refund and contact.** Pricing and shipping are not counted as missing, since many service businesses have neither.
26. **Websites that cannot be captured.** `website_reachable` is false, and policy pages are counted from the links the merchant gave. So an uncaptured site with only a products link shows 4 missing policy pages.
27. **`product_category_count`** is the number of section headings on the products page.
28. **`restricted_keyword_hits`** is the number of different restricted keywords found, not the number of times they appear.
29. **Website similarity** compares runs of three words across the home, products and other pages. Policy and contact pages are left out because they read alike on most shops. 80% or more counts as a look-alike.
30. **Restricted keywords** come from the owner's rules file (29 words from public prohibited-business lists). On the bundled demo sites only Miracle Mango matches, on "miracle cure". Matching is plain text search, so a keyword also matches inside a longer word.

## Risk

31. **Risk is never stored.** Score, band, fired rules and links are worked out fresh each time. This is what makes re-scoring live.
32. **The rules are the owner's draft (v0.2), replacing the five placeholder rules the demo first shipped with.** Comment lines naming real payment companies or card networks are worded generically ("a payment aggregator's public …", "card-network rules") because the spec bans real company names and the Rules page shows the file on screen. Under v0.2: Wobbly Ladder scores 45 (R002), Miracle Mango 35 (R005), Dusty Attic 100 (R003 hard stop), Sikka Swap 135 (R004 hard stop plus R005); the other seeded cases score 0. The original placeholder rules are kept as a test fixture (see 49).
33. **`mcc_risk_tier` before the agent sets an MCC** uses the merchant's own category. If there is none it is "medium".
34. **`business_age_months`** uses the registry incorporation date, else the GST registration date, else the Udyam date, else "na".
35. **`signatory_in_registry`** is true when the signatory's name matches a registry name at 80% or more.
36. **Drafts are not scored and are ignored when looking for linked merchants.**
37. **Number comparisons on "na" are false.** A rule such as `business_age_months < 6` does not fire when the age is unknown.
38. **Rules page.** A switch saves at once. Text edits show their effect in the score table as you type and are saved with "Save rules". Invalid text cannot be saved. If saved rules ever become unreadable, the app falls back to the shipped rules.
39. **The fee rate** (default 2%) is in `src/config/products.yaml`.

## Activation and products

40. **Product eligibility uses the same condition format as risk rules**, so there is one thing to learn. `requires_item` names a review item that must be Approved (used for IEC).
41. **International payments** needs the merchant to have asked for it, the IEC item Approved, and a low or medium risk category. The IEC upload appears on the business details step, next to the product list, when the merchant ticks International.
42. **The agent can tick an eligible product the merchant did not ask for.**

## Shell, seed and wording

43. **Eleven seeded cases**, built by replaying real actions, with dates spread over the last twelve days.
44. **"Open a sample case"** opens Wobbly Ladder on its Risk tab: under the owner's current rules it is the one seeded case where a rule fires. Revisit when more rules are written.
45. **Case numbers** look like `KYC-1001`.
46. **Emails come from "Demo Payments"**, a made-up payment aggregator.
47. **Which side am I on.** The merchant side has a light top bar; the agent desk and risk pages have a dark one.
48. **Reset demo data** asks for confirmation first.
49. **Tests do not read the real rules.** Tests that need particular rules (hard stop, look-alike, bank mismatch) score cases against `src/logic/fixtures/placeholder-rules.yaml`, a frozen copy of the original placeholder rules. Only one test reads `src/config/rules.yaml`, and it checks just that the file is valid and uses known signal names. So editing the rules never blocks the live site from updating.
50. **Rule changes reach returning visitors automatically.** The browser saves the rules together with a copy of the `rules.yaml` it last saw. On the next visit, if the saved rules are that same text (the visitor never edited them), the app switches to the current `rules.yaml`. If the visitor edited them on the Rules page, their edit is kept until they press Reset. Saved cases are kept either way. The storage name moved to `kycdesk.v2` once, when the placeholder rules were replaced, because older saves did not record which rules they came from.
51. **First visit is fast.** The seeded websites are read all at once, and within each site every page linked from the same page is fetched together. Before, the 44 pages were read one after another (about 12 seconds on the live site).
52. **On phones the agent queue is a list of cards**, one per case, instead of a table that needed sideways scrolling. The table returns from tablet width up.
53. **Credit line on the landing page and in the README.** It names the owner (Sreehari S, as on his commits), describes him as a merchant onboarding analyst, says the software was written with Claude Code, and links to the code. Being open about the AI tool avoids an awkward question in an interview.
54. **Hard stops are written as verified facts.** R003 fires on a struck-off registry record; R004 fires on a prohibited business category, whether the merchant declared it or the agent set it after reading the evidence. Restricted words on a website are not a hard stop (R005 gives 35 points and a review), because keywords produce false positives. The reviewer turns a confirmed keyword lead into a hard stop by setting the category code. Hard stops carry 100 points so the case also shows as high risk in the queue.
55. **Prohibited categories are the MCC tier "restricted".** The spec's four tiers were kept rather than adding a fifth. "Restricted" now means "not onboarded": betting and real-money gaming (7995, banned by the Online Gaming Act 2025), crypto purchase and exchange (6051, a policy choice: crypto is not illegal in India), alcohol (5921), tobacco (5993) and dating and escort services (7273, added).
56. **A ninth demo website and a twelfth seeded case.** The spec asks for 6 to 8 demo sites. A ninth (sikka-swap) was added so the crypto hard stop has visible evidence: a site that sells bitcoin under a "software tools" brand. The seeded cases go from 11 to 12, still within the spec's 10 to 12. A sixth sample merchant (Fantasy Fielders) lets a visitor trigger a hard stop from the form; its website is a .example address, so it is not captured.
