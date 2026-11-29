# Demo script: a 90-second screen recording

One merchant, from application to approval, with one rejection on the way. No typing of real data at any point.

## Before you press record

1. Open the app and press **Reset demo data** (top right), so you start clean.
2. Make the browser window wide (about 1280 pixels) so the agent desk shows evidence and buttons side by side.
3. Stay on the landing page.

Run through it once before recording. It takes about four minutes the first time and 90 seconds once you know the clicks.

## The recording

| Time | What you do | What to say |
|---|---|---|
| 0:00 | Landing page. Point at the banner. | "This is a demo of a merchant onboarding desk at a payment aggregator. All data is synthetic and nothing leaves the browser." |
| 0:07 | Press **Start as a merchant**. | "I start as a merchant applying for a payment account." |
| 0:10 | Step 1: press **Fill with sample data** (Teapot Tales), then **Continue**. | "A sole proprietor selling tea." |
| 0:15 | Step 2: **Fill with sample data**. Pause on the green ticks, then **Continue**. | "PAN, Aadhaar OTP and GSTIN are checked. Formats are validated for real; the lookups are simulated." |
| 0:23 | Step 3: **Fill with sample data**. Wait for the links to fill in, then **Continue**. | "The app reads the merchant's website and finds the policy pages itself." |
| 0:31 | Steps 4 and 5: **Fill with sample data**, **Continue**, twice. Pause on the penny drop result. | "Business details, then a penny drop on the bank account with a name match." |
| 0:39 | Step 6: **Submit application**. | "Submitted. The merchant gets an acknowledgement email." |
| 0:43 | Press **Now check the agent side →**. | "Now I switch chairs and become the onboarding agent." |
| 0:46 | Open the **Bank** tab. Press **Reject**, pick "Bank account name does not match the legal name", type a short note, press **Reject item**. | "Every item has its evidence next to three decisions. I reject the bank account with a reason." |
| 0:55 | Press **Send back to merchant**, then **See the merchant side →**. | "The case goes back, and the merchant sees exactly what to fix and why." |
| 1:00 | Press **Fix this**, then **Save fix and go back**, then **Resubmit**. | "The merchant fixes it and resubmits. The item's history is kept." |
| 1:06 | Click **See this case on the agent desk**. On Identity, Website, Business and Bank press **Approve all submitted items** (on Business, pick an MCC first). Press **Mark empty optional items Not required**. | "Back as the agent, I approve the items and set the category code." |
| 1:17 | Open the **Risk** tab. Scroll past the score and signals. Type a note, tick **Risk reviewed**. | "The risk tab scores the case from rules I can edit, and shows linked merchants and website checks." |
| 1:24 | Open the **Activation** tab. Point at the four ticks. Press **Activate**. | "Activation is gated: all four conditions must pass." |
| 1:28 | Press **See the merchant side →**. Hold on the Approved screen and the inbox. | "And the merchant sees the approval and the activation email." |

## If you have 30 more seconds

Pick one of these. Each shows a risk idea in one screen.

- **PAN that belongs to someone else.** Agent desk, open **Wobbly Ladder**, Risk tab. The LLP gave a personal PAN in another name, so rule R002 fires and the case lands in the medium band.
- **Look-alike merchants.** Open **Zippy Zebra Gadgets**, Risk tab. The linked-merchants panel shows a second shop with a near-identical website and the same phone number. (No rule scores this yet.)
- **Live rules.** Risk dashboard, **Rules**. Switch off R002 and watch Wobbly Ladder drop from 45 to 0 in the table at once.
- **Restricted wording.** Open **Miracle Mango Wellness**, Risk tab. "Miracle cure" on the website fires R005: 35 points and a forced review, not a hard stop.
- **Hard stop.** Open **Sikka Swap**, Activation tab. It applied as a software seller, but its website sells bitcoin. The reviewer set the crypto category code, so R004 blocks activation whatever else is approved.
- **Trigger a hard stop yourself.** Start as a merchant, pick **Fantasy Fielders** (real-money fantasy cricket) in the sample list, fill and submit. The agent desk shows it as high risk with a hard stop straight away.

## After recording

Press **Reset demo data** again if you want to record another take.
