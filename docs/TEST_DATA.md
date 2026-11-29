# Test data

Every value the simulated checks know about, and what each returns. All of it is invented.

This page was generated from `src/config/test-identities.json` and `src/config/personas.json`. If you edit those files, update this page to match.

**Anything not listed here returns "Not found in demo data".**

## The quick way

You do not need to type any of these. On every step of the merchant form, pick a sample merchant and press **Fill with sample data**.

## Sample merchants (the "Fill with sample data" list)

| Sample merchant | Entity type | Legal name | Website or app | What it shows |
|---|---|---|---|---|
| Teapot Tales | Sole proprietor | Meera Chaiwala | https://teapot-tales.demo | sole proprietor, clean |
| Cloud Nine Cushions | Private / Public Ltd | Cloud Nine Cushions Private Limited | https://cloud-nine-cushions.demo | company, wants international |
| Pintu Teaches | Individual | Pintu Pencilwala | https://pintu-teaches.example | individual tutor, website not captured |
| Jolly Jalebi | LLP | Jolly Jalebi Events LLP | https://apps.example/jolly-jalebi | LLP, app only |
| Hopscotch Toys | Partnership firm | Hopscotch Toys & Co | https://hopscotch-toys.example | partnership firm |
| Fantasy Fielders | Sole proprietor | Bunty Ballebaaz | https://fantasy-fielders.example | real-money fantasy cricket: declares category 7995, so R004 stops it as soon as it is submitted |

## Seeded cases (already on the agent desk)

| Case | Merchant | Entity type | Starts as | What it shows |
|---|---|---|---|---|
| KYC-1001 | Moonbeam Kites | Private / Public Ltd | Activated | clean low-risk company |
| KYC-1002 | Giggle Pickle Foods | Sole proprietor | Submitted | bank name mismatch |
| KYC-1003 | Doodle Den | Individual | Action required | missing policy pages |
| KYC-1004 | Everything Bazaar | Partnership firm | Submitted | mixed catalogue |
| KYC-1005 | Wobbly Ladder | LLP | Submitted | PAN does not fit the entity |
| KYC-1006 | Dusty Attic | Private / Public Ltd | Rejected | struck-off company |
| KYC-1007 | Miracle Mango Wellness | Sole proprietor | Submitted | restricted wording: R005 fires (35, medium) |
| KYC-1008 | Zippy Zebra Gadgets | Sole proprietor | Submitted | look-alike website (1 of 2) |
| KYC-1009 | Speedy Stripe Gizmos | Individual | Resubmitted | look-alike website (2 of 2) |
| KYC-1010 | Paper Boat | Partnership firm | Draft | unfinished draft |
| KYC-1011 | Quiet Thunder | LLP | Resubmitted | app only, resubmitted |
| KYC-1012 | Sikka Swap | Sole proprietor | Submitted | declared software, website sells crypto; agent set MCC 6051, so R004 hard stop plus R005 (135, high) |

## OTP

The Aadhaar OTP is always **123456**. It is shown on screen as "Demo OTP: 123456". Any other OTP returns "Wrong OTP".

## PAN

Format: `AAAAA9999A`. The 4th letter must fit the entity: **P** for individual and sole proprietor, **C** for company, **F** for LLP and partnership. A PAN whose 4th letter does not fit gives a warning, not a block.

| PAN | Name returned | Result |
|---|---|---|
| `DEMPC0101A` | MEERA CHAIWALA | PAN is valid |
| `DEMCC0102B` | CLOUD NINE CUSHIONS PRIVATE LIMITED | PAN is valid |
| `DEMPT0102C` | ARJUN TAKIYA | PAN is valid |
| `DEMPP0103D` | PINTU PENCILWALA | PAN is valid |
| `DEMFJ0104E` | JOLLY JALEBI EVENTS LLP | PAN is valid |
| `DEMPJ0104F` | CHINTU JALEBI | PAN is valid |
| `DEMFH0105G` | HOPSCOTCH TOYS AND CO | PAN is valid |
| `DEMPG0105H` | ESHA GILLI | PAN is valid |
| `DEMPD0105J` | FARHAN DANDA | PAN is valid |
| `DEMCM0111A` | MOONBEAM KITES PRIVATE LIMITED | PAN is valid |
| `DEMPP0111B` | GAGAN PATANGBAAZ | PAN is valid |
| `DEMPN0112C` | TARA NIMBUPANI | PAN is valid |
| `DEMPD0113D` | BOBBY DOODLEWALA | PAN is valid |
| `DEMFE0114E` | EVERYTHING BAZAAR AND SONS | PAN is valid |
| `DEMPS0114F` | INDU SABKUCH | PAN is valid |
| `DEMPS0114G` | JATIN SABKUCH | PAN is valid |
| `DEMPW0115H` | KAMAL SEEDHI | PAN is valid |
| `DEMCD0116K` | DUSTY ATTIC ANTIQUES PRIVATE LIMITED | PAN is valid |
| `DEMPP0116L` | LALIT PURANA | PAN is valid |
| `DEMPA0117M` | NANDU AAMRAS | PAN is valid |
| `DEMPD0118N` | OMI DHAARI | PAN is valid |
| `DEMPL0119P` | PARI LAKEER | PAN is valid |
| `DEMFP0120Q` | PAPER BOAT STATIONERS | PAN is valid |
| `DEMPK0120R` | RAVI KAGAZ | PAN is valid |
| `DEMPK0120S` | SONA KASHTI | PAN is valid |
| `DEMFQ0121T` | QUIET THUNDER STUDIOS LLP | PAN is valid |
| `DEMPG0121U` | UMA GARAJ | PAN is valid |
| `DEMPS0122V` | RAJU SIKKAWALA | PAN is valid |
| `DEMPB0123W` | BUNTY BALLEBAAZ | PAN is valid |
| `DEMPX9999X` | INACTIVE TEST PERSON | **PAN is inactive** |

## Aadhaar

Format: 12 digits. Only numbers starting with `0000` are accepted, so a real number cannot be typed by mistake. Only the last 4 digits are stored.

| Aadhaar test number | Name returned | Result |
|---|---|---|
| `0000 1111 0101` | Meera Chaiwala | Verified with the OTP |
| `0000 1111 0102` | Arjun Takiya | Verified with the OTP |
| `0000 1111 0103` | Pintu Pencilwala | Verified with the OTP |
| `0000 1111 0104` | Chintu Jalebi | Verified with the OTP |
| `0000 1111 0105` | Esha Gilli | Verified with the OTP |
| `0000 1111 0111` | Gagan Patangbaaz | Verified with the OTP |
| `0000 1111 0112` | Tara Nimbupani | Verified with the OTP |
| `0000 1111 0113` | Bobby Doodlewala | Verified with the OTP |
| `0000 1111 0114` | Indu Sabkuch | Verified with the OTP |
| `0000 1111 0115` | Kamal Seedhi | Verified with the OTP |
| `0000 1111 0116` | Lalit Purana | Verified with the OTP |
| `0000 1111 0117` | Nandu Aamras | Verified with the OTP |
| `0000 1111 0118` | Omi Dhaari | Verified with the OTP |
| `0000 1111 0119` | Pari Lakeer | Verified with the OTP |
| `0000 1111 0120` | Ravi Kagaz | Verified with the OTP |
| `0000 1111 0121` | Uma Garaj | Verified with the OTP |
| `0000 1111 0122` | Raju Sikkawala | Verified with the OTP |
| `0000 1111 0123` | Bunty Ballebaaz | Verified with the OTP |
| `0000 9999 9999` | none | **Fails**: Aadhaar verification failed for this number |

## GSTIN

Format: 15 characters. Characters 3 to 12 must equal the PAN (a mismatch gives a warning).

| GSTIN | Legal name | Trade name | Status | Registered on |
|---|---|---|---|---|
| `99DEMPC0101A1Z1` | MEERA CHAIWALA | TEAPOT TALES | Active | 2022-04-11 |
| `99DEMCC0102B1Z2` | CLOUD NINE CUSHIONS PRIVATE LIMITED | CLOUD NINE CUSHIONS | Active | 2021-05-02 |
| `99DEMCM0111A1Z1` | MOONBEAM KITES PRIVATE LIMITED | MOONBEAM KITES | Active | 2018-08-20 |
| `99DEMPA0117M1Z7` | NANDU AAMRAS | MIRACLE MANGO WELLNESS | Active | 2026-06-01 |
| `99DEMFQ0121T1Z1` | QUIET THUNDER STUDIOS LLP | QUIET THUNDER | Active | 2022-11-15 |
| `99DEMPS0122V1Z2` | RAJU SIKKAWALA | SIKKA SWAP | Active | 2025-09-01 |
| `99DEMPX9999X1Z9` | INACTIVE TEST PERSON | CANCELLED TEST TRADERS | **Cancelled** | 2019-01-01 |

## Udyam

Format: `UDYAM-XX-00-0000000`.

| Udyam number | Enterprise name | Type | Registered on |
|---|---|---|---|
| `UDYAM-XX-00-0000112` | GIGGLE PICKLE FOODS | Micro | 2023-02-14 |
| `UDYAM-XX-00-0000118` | ZIPPY ZEBRA GADGETS | Micro | 2026-08-05 |
| `UDYAM-XX-00-0000123` | FANTASY FIELDERS | Micro | 2024-03-10 |

## CIN (company registry)

Format: `L` or `U`, 5 digits, 2 letters, 4 digits, 3 letters, 6 digits.

| CIN | Name | Status | Incorporated | Authorised capital | Paid-up capital | Directors | Listed |
|---|---|---|---|---|---|---|---|
| `U00000XX2021PTC000102` | CLOUD NINE CUSHIONS PRIVATE LIMITED | Active | 2021-03-15 | Rs 1,000,000 | Rs 500,000 | Arjun Takiya, Bela Razai | No |
| `U00000XX2018PTC000111` | MOONBEAM KITES PRIVATE LIMITED | Active | 2018-06-10 | Rs 2,500,000 | Rs 1,500,000 | Gagan Patangbaaz, Hema Manjha | No |
| `U00000XX2009PTC000116` | DUSTY ATTIC ANTIQUES PRIVATE LIMITED | **Struck off** | 2009-11-03 | Rs 500,000 | Rs 100,000 | Lalit Purana, Mala Purana | No |

Each record also returns its registered address.

## LLPIN (LLP registry)

Format: `AAA-1234`.

| LLPIN | Name | Status | Incorporated | Authorised capital | Paid-up capital | Partners | Listed |
|---|---|---|---|---|---|---|---|
| `DEM-0104` | JOLLY JALEBI EVENTS LLP | Active | 2020-08-01 | not applicable | Rs 300,000 | Chintu Jalebi, Dolly Imarti | No |
| `DEM-0115` | WOBBLY LADDER CONSULTANTS LLP | Active | 2023-01-20 | not applicable | Rs 100,000 | Kamal Seedhi, Neha Paidaan | No |
| `DEM-0121` | QUIET THUNDER STUDIOS LLP | Active | 2022-09-09 | not applicable | Rs 200,000 | Uma Garaj, Vikram Bijli | No |

Each record also returns its registered address.

## Bank accounts (penny drop)

IFSC format: 4 letters, a zero, 6 characters. The bank codes are invented: `DEMO` = Demo Bank of Nowhere, `FAKE` = Fake Cooperative Bank, `TEST` = Test Savings Bank.

The name-match percentage compares the name at the bank with the legal name on the application.

| Account number | IFSC | Name at bank | Result |
|---|---|---|---|
| `000000010101` | `DEMO0000101` | MEERA CHAIWALA | Penny drop succeeds |
| `000000010102` | `DEMO0000102` | CLOUD NINE CUSHIONS PVT LTD | Penny drop succeeds |
| `000000010103` | `DEMO0000103` | PINTU PENCILWALA | Penny drop succeeds |
| `000000010104` | `DEMO0000104` | JOLLY JALEBI EVENTS LLP | Penny drop succeeds |
| `000000010105` | `DEMO0000105` | HOPSCOTCH TOYS & CO | Penny drop succeeds |
| `000000010111` | `DEMO0000111` | MOONBEAM KITES PRIVATE LIMITED | Penny drop succeeds |
| `000000010112` | `FAKE0000112` | BUBBLY SODA TRADERS | Penny drop succeeds |
| `000000010113` | `DEMO0000113` | BOBBY DOODLEWALA | Penny drop succeeds |
| `000000010114` | `DEMO0000114` | EVERYTHING BAZAAR AND SONS | Penny drop succeeds |
| `000000010115` | `DEMO0000115` | WOBBLY LADDER CONSULTANTS LLP | Penny drop succeeds |
| `000000010116` | `DEMO0000116` | DUSTY ATTIC ANTIQUES PVT LTD | Penny drop succeeds |
| `000000010117` | `DEMO0000117` | NANDU AAMRAS | Penny drop succeeds |
| `000000010118` | `DEMO0000118` | OMI DHAARI | Penny drop succeeds |
| `000000010119` | `DEMO0000119` | PARI LAKEER | Penny drop succeeds |
| `000000010121` | `DEMO0000121` | QUIET THUNDER STUDIOS LLP | Penny drop succeeds |
| `000000010122` | `DEMO0000122` | RAJU SIKKAWALA | Penny drop succeeds |
| `000000010123` | `DEMO0000123` | BUNTY BALLEBAAZ | Penny drop succeeds |
| `000000099999` | `DEMO0000999` | none | **Fails**: account closed or invalid |

## Demo websites

Type one of these in the website field and the app reads the bundled pages. Any other address is saved as a link and marked "Not captured: live crawling is off in the demo".

| Address | What it shows |
|---|---|
| `https://teapot-tales.demo` | Clean store. All policy pages, contact details, 3 categories. |
| `https://cloud-nine-cushions.demo` | Clean store, with a pricing page as well. |
| `https://moonbeam-kites.demo` | Clean store (used by the seeded activated case). |
| `https://doodle-den.demo` | Missing policy pages: no terms, privacy or refund page. |
| `https://everything-bazaar.demo` | Mixed catalogue: 8 unrelated product categories. |
| `https://miracle-mango.demo` | Restricted wording: matches "miracle cure" from the keyword list. |
| `https://sikka-swap.demo` | Crypto exchange behind a "software tools" brand: matches "crypto" and "bitcoin". |
| `https://zippy-zebra.demo` | Look-alike pair, 1 of 2. |
| `https://speedy-stripe.demo` | Look-alike pair, 2 of 2. Same text as Zippy Zebra, same phone number, no postal address. |

## Values that fail on purpose

| Value | Where | What happens |
|---|---|---|
| `0000 9999 9999` | Aadhaar | Verification fails |
| `DEMPX9999X` | PAN | PAN is inactive |
| `99DEMPX9999X1Z9` | GSTIN | GSTIN is cancelled |
| `000000099999` with `DEMO0000999` | Bank | Penny drop fails |
| `U00000XX2009PTC000116` | CIN | Company is struck off: R003 hard stop |
| Category 7995, 6051, 5921, 5993 or 7273 | Business category or MCC | Prohibited line of business: R004 hard stop |
| `DEMPW0115H` on an LLP | PAN | 4th letter is P, should be F; the name on it is a person's, so R002 fires |
| `000000010112` with `FAKE0000112` | Bank | Name at bank is BUBBLY SODA TRADERS (name mismatch) |
