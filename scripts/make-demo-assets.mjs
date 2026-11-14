// Draws the bundled demo files and writes them into public/.
// Run with:  npm run make-assets
//
// Part 1 (this file):        sample documents, each watermarked SAMPLE.
// Part 2 (demo-sites.mjs):   the small fake merchant websites.
//
// The output is committed to git, so you only need to run this after editing it.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeDemoSites } from './demo-sites.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

const DOCS = {
  business_proof: ['Shop and Establishment Certificate', ['Issued to: SAMPLE TRADER', 'Nature of business: Retail', 'Registration no: SE/DEMO/000000', 'Valid until: 31 March 2099']],
  llp_deed: ['Limited Liability Partnership Deed', ['This deed is made between the partners', 'named in the first schedule.', '1. Name of the LLP', '2. Business of the LLP', '3. Contribution of partners', '4. Designated partners']],
  moa: ['Memorandum of Association', ['1. Name clause', '2. Registered office clause', '3. Objects clause', '4. Liability clause', '5. Capital clause', '6. Subscription clause']],
  aoa: ['Articles of Association', ['1. Interpretation', '2. Share capital', '3. Transfer of shares', '4. General meetings', '5. Directors', '6. Accounts and audit']],
  partnership_deed: ['Deed of Partnership', ['This deed is made between the partners', 'named below.', '1. Name and place of business', '2. Capital contribution', '3. Profit sharing ratio', '4. Authorised partner']],
  iec: ['Importer Exporter Code Certificate', ['IEC number: 0000000000', 'Name: SAMPLE EXPORTER', 'Date of issue: 01 January 2020', 'Status: Active']],
  other: ['Supporting Document', ['Any other paper the merchant', 'wishes to share with the', 'onboarding team.']],
};

function docSvg(title, lines) {
  const body = lines
    .map((line, i) => `<text x="60" y="${250 + i * 44}" font-size="22" fill="#14213d">${line}</text>`)
    .join('\n  ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" font-family="Georgia, serif">
  <rect width="600" height="800" fill="#ffffff"/>
  <rect x="24" y="24" width="552" height="752" fill="none" stroke="#14213d" stroke-width="2"/>
  <rect x="34" y="34" width="532" height="732" fill="none" stroke="#14213d" stroke-width="0.75"/>
  <text x="300" y="110" font-size="15" text-anchor="middle" fill="#4d5a75">Republic of Demopur (a made-up place)</text>
  <text x="300" y="160" font-size="27" text-anchor="middle" font-weight="bold" fill="#14213d">${title}</text>
  <line x1="60" y1="190" x2="540" y2="190" stroke="#14213d" stroke-width="1"/>
  ${body}
  <line x1="60" y1="640" x2="250" y2="640" stroke="#14213d" stroke-width="1"/>
  <text x="60" y="665" font-size="15" fill="#4d5a75">Authorised signature</text>
  <circle cx="460" cy="640" r="52" fill="none" stroke="#5b2a86" stroke-width="3"/>
  <text x="460" y="636" font-size="13" text-anchor="middle" fill="#5b2a86" font-family="Arial, sans-serif" font-weight="bold">DEMO SEAL</text>
  <text x="460" y="654" font-size="11" text-anchor="middle" fill="#5b2a86" font-family="Arial, sans-serif">not a real office</text>
  <text x="300" y="440" font-size="120" text-anchor="middle" fill="#b3261e" fill-opacity="0.16" font-family="Arial, sans-serif" font-weight="bold" transform="rotate(-32 300 400)">SAMPLE</text>
  <text x="300" y="745" font-size="13" text-anchor="middle" fill="#b3261e" font-family="Arial, sans-serif">SAMPLE DOCUMENT. Synthetic. Not issued by any authority.</text>
</svg>
`;
}

mkdirSync(join(root, 'sample-docs'), { recursive: true });
for (const [slot, [title, lines]] of Object.entries(DOCS)) {
  writeFileSync(join(root, 'sample-docs', `${slot}.svg`), docSvg(title, lines));
}
console.log(`Wrote ${Object.keys(DOCS).length} sample documents`);

const siteCount = writeDemoSites(join(root, 'demo-sites'));
console.log(`Wrote ${siteCount} demo websites`);
