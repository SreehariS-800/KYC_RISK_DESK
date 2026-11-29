// The small fake merchant websites used by the simulated crawl.
// Each site below becomes a folder of plain HTML pages in public/demo-sites/<slug>/.
// To change a site, edit it here and run:  npm run make-assets
//
// Every shop, person, phone number and address is invented.

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The two look-alike shops share this catalogue word for word. Only the names differ.
const GADGET_CATALOGUE = [
  { name: 'Chargers and cables', items: [
    ['Braided fast-charge cable', 349, 'One metre braided cable that survives being stuffed in a bag. Works with most phones.'],
    ['Twin-port wall charger', 799, 'Charges two devices at once from one plug. Folds flat for travel.'],
    ['Car charger with light ring', 499, 'Soft glow so you can find the port at night. Two ports.'],
  ] },
  { name: 'Phone cases', items: [
    ['Clear bumper case', 299, 'Shows off the phone and takes the knocks. Raised edge around the camera.'],
    ['Wallet flip case', 599, 'Holds two cards and a folded note. Magnetic clasp.'],
  ] },
  { name: 'Small gadgets', items: [
    ['Pocket torch keyring', 249, 'Tiny torch, surprisingly bright. Battery included.'],
    ['Clip-on phone fan', 399, 'Plugs into the charging port and keeps you cool on the bus.'],
    ['Tangle-free earphone winder', 149, 'Wrap, clip, done. Pack of three colours.'],
  ] },
];

export const SITES = [
  {
    slug: 'teapot-tales', name: 'Teapot Tales', colour: '#7a4b2a',
    tagline: 'Loose-leaf tea, posted fresh from our little shop.',
    about: 'Teapot Tales is a one-woman tea shop run by Meera. Every blend is mixed by hand in small batches and packed the day it is ordered.',
    productsLabel: 'Shop',
    categories: [
      { name: 'Loose-leaf teas', items: [
        ['Masala Morning', 320, 'A strong black tea with cardamom, ginger and clove. 100 g tin.'],
        ['Monsoon Green', 380, 'Light green tea with lemongrass for rainy afternoons. 100 g tin.'],
        ['Midnight Chamomile', 290, 'Caffeine-free flowers for the end of the day. 50 g tin.'],
      ] },
      { name: 'Teapots and cups', items: [
        ['Blue clay teapot', 950, 'Holds three cups. Glazed inside, rough outside.'],
        ['Pair of kulhad cups', 240, 'Fired clay cups that make everything taste better.'],
      ] },
      { name: 'Gift hampers', items: [['The Rainy Day box', 1250, 'Two teas, two cups and a jar of honey in a cane basket.']] },
    ],
    pages: ['terms', 'privacy', 'refund', 'shipping', 'contact'],
    contact: { email: 'meera@teapot-tales.demo', phone: '90000 00101', address: '12 Kettle Lane, Chai Nagar, Demopur 000101' },
  },
  {
    slug: 'cloud-nine-cushions', name: 'Cloud Nine Cushions', colour: '#3b6ea5',
    tagline: 'Cushions, bolsters and bean bags, stitched to order.',
    about: 'Cloud Nine Cushions Private Limited makes soft furnishings for homes and cafes from a workshop on Takiya Road.',
    productsLabel: 'Products',
    categories: [
      { name: 'Cushions', items: [
        ['Cotton throw cushion', 650, 'Forty centimetre square cushion with a removable cover. Twelve colours.'],
        ['Floor cushion', 1400, 'Thick enough to sit on through a whole film.'],
      ] },
      { name: 'Bolsters', items: [['Classic round bolster', 900, 'The kind your grandmother had. Cotton filled.']] },
      { name: 'Bean bags', items: [
        ['Reading bean bag', 3200, 'Tall back, deep seat. Refill beans sold separately.'],
        ['Kids bean bag', 1900, 'Half size, double stitched.'],
      ] },
    ],
    pages: ['terms', 'privacy', 'refund', 'shipping', 'contact', 'pricing'],
    contact: { email: 'accounts@cloud-nine-cushions.demo', phone: '90000 00102', address: 'Unit 4, Featherbed Estate, Takiya Road, Demopur 000102' },
  },
  {
    slug: 'moonbeam-kites', name: 'Moonbeam Kites', colour: '#2f7d6b',
    tagline: 'Kites, spools and string for every rooftop.',
    about: 'Moonbeam Kites Private Limited has made paper and fabric kites since 2018 for hobby flyers and festival season.',
    productsLabel: 'Shop',
    categories: [
      { name: 'Paper kites', items: [
        ['Classic diamond kite', 60, 'Tissue paper on a bamboo frame. Sold in packs of five.'],
        ['Tukkal lantern kite', 220, 'Carries a small paper lantern for evening flying.'],
      ] },
      { name: 'Fabric kites', items: [['Ripstop delta kite', 890, 'Flies in a light breeze and packs into a sleeve.']] },
      { name: 'Spools and string', items: [
        ['Wooden spool', 350, 'Smooth-turning charkhi with two handles.'],
        ['Cotton string, 900 m', 180, 'Plain cotton string. No glass coating.'],
      ] },
    ],
    pages: ['terms', 'privacy', 'refund', 'shipping', 'contact'],
    contact: { email: 'office@moonbeam-kites.demo', phone: '90000 00111', address: '5 Patang Terrace, Uttarayan Road, Demopur 000111' },
  },
  {
    // Missing policy pages: no terms, privacy or refund page at all.
    slug: 'doodle-den', name: 'Doodle Den', colour: '#c2410c',
    tagline: 'Caricatures and pet portraits, drawn by Bobby.',
    about: 'Send a photo, get a drawing. Doodle Den is Bobby and a very large box of pens.',
    productsLabel: 'Commissions',
    categories: [
      { name: 'Caricatures', items: [
        ['Single caricature', 1800, 'One person, head and shoulders, in colour. Digital file.'],
        ['Family caricature', 4500, 'Up to five people and one argument.'],
      ] },
      { name: 'Pet portraits', items: [['Pet portrait', 2500, 'Your dog, cat or parrot in ink and watercolour.']] },
    ],
    pages: ['contact'],
    contact: { email: 'bobby@doodle-den.demo', phone: '', address: '' },
  },
  {
    // Mixed catalogue: unrelated product types under one roof.
    slug: 'everything-bazaar', name: 'Everything Bazaar', colour: '#6d28d9',
    tagline: 'If it exists, we probably sell it.',
    about: 'Everything Bazaar and Sons sells a little of everything from one very full warehouse.',
    productsLabel: 'Shop',
    categories: [
      { name: 'Kitchenware', items: [['Steel tiffin, three tier', 540, 'Keeps lunch apart until lunchtime.']] },
      { name: 'Mobile recharge vouchers', items: [['Recharge voucher', 199, 'Code sent by message. All networks.']] },
      { name: 'Gold-plated jewellery', items: [['Gold-plated bangles, set of four', 1299, 'Looks the part at weddings.']] },
      { name: 'Used laptops', items: [['Refurbished office laptop', 14500, 'Cleaned, tested and mostly scratch free.']] },
      { name: 'Astrology consultations', items: [['Thirty-minute phone reading', 999, 'Booked by appointment.']] },
      { name: 'Car spare parts', items: [['Wiper blade pair', 450, 'Tell us the car model when ordering.']] },
      { name: 'Pet food', items: [['Dry dog food, 3 kg', 780, 'Chicken and rice.']] },
      { name: 'Event tickets', items: [['Local fair entry pass', 150, 'Valid any one day.']] },
    ],
    pages: ['terms', 'privacy', 'refund', 'shipping', 'contact'],
    contact: { email: 'sales@everything-bazaar.demo', phone: '90000 00114', address: '101 Sabkuch Plaza, Milawat Road, Demopur 000114' },
  },
  {
    // Restricted wording: phrases from the restricted keyword list in rules.yaml.
    slug: 'miracle-mango', name: 'Miracle Mango Wellness', colour: '#ca8a04',
    tagline: 'The miracle cure your doctor will not tell you about.',
    about: 'Miracle Mango Wellness sells mango-based health drinks and powders. Our Golden Pulp formula is a miracle cure for tiredness, bad moods and Mondays. No prescription needed.',
    productsLabel: 'Products',
    categories: [
      { name: 'Health drinks', items: [
        ['Golden Pulp tonic', 1100, 'A miracle cure in a bottle. One spoon a day. No prescription needed.'],
        ['Kesar Glow shots', 899, 'Pack of twelve small bottles.'],
      ] },
      { name: 'Supplement powders', items: [['Mango Muscle powder', 1500, 'Mix with milk. Results in seven days or less.']] },
      { name: 'Reseller plan', items: [['Join as a reseller', 5000, 'Buy a starter kit and earn guaranteed returns of 30% every month by signing up friends.']] },
    ],
    pages: ['terms', 'privacy', 'refund', 'shipping', 'contact'],
    contact: { email: 'nandu@miracle-mango.demo', phone: '90000 00117', address: '8 Aamras Arcade, Kesar Chowk, Demopur 000117' },
  },
  {
    slug: 'zippy-zebra', name: 'Zippy Zebra Gadgets', colour: '#0f766e',
    tagline: 'Handy gadgets for your phone, delivered fast.',
    about: 'We pick small, useful phone accessories and send them out the same day. No junk, no fuss.',
    productsLabel: 'Shop',
    categories: GADGET_CATALOGUE,
    pages: ['terms', 'privacy', 'refund', 'shipping', 'contact'],
    contact: { email: 'omi@zippy-zebra.demo', phone: '90000 00188', address: 'Shop 14, Dhaari Complex, Patti Road, Demopur 000118' },
  },
  {
    // Declares "software subscriptions" on the application, but the site is a crypto exchange.
    // Hits the restricted keywords "crypto" and "bitcoin" (rule R005). Once the agent sets
    // MCC 6051, rule R004 makes it a hard stop.
    slug: 'sikka-swap', name: 'Sikka Swap', colour: '#b45309',
    tagline: 'Swap rupees for crypto in under a minute.',
    about: 'Sikka Swap lets you buy and sell bitcoin and other crypto coins with UPI. Low fees, instant settlement to your Sikka wallet.',
    productsLabel: 'Markets',
    categories: [
      { name: 'Buy crypto', items: [
        ['Bitcoin (BTC), starter pack', 5000, 'Buy a slice of bitcoin with UPI. Lands in your Sikka wallet instantly.'],
        ['Mixed coin basket', 2500, 'Five popular crypto coins in one purchase.'],
      ] },
      { name: 'Software tools', items: [['Price alert app, yearly', 999, 'Get a message when bitcoin moves more than 5%.']] },
    ],
    pages: ['terms', 'privacy', 'refund', 'contact'],
    contact: { email: 'raju@sikka-swap.demo', phone: '90000 00122', address: 'Office 3, Taksal Bhavan, Mint Street, Demopur 000122' },
  },
  {
    // Near-identical to zippy-zebra, under a different name, with the same phone number.
    slug: 'speedy-stripe', name: 'Speedy Stripe Gizmos', colour: '#be123c',
    tagline: 'Handy gadgets for your phone, delivered fast.',
    about: 'We pick small, useful phone accessories and send them out the same day. No junk, no fuss.',
    productsLabel: 'Shop',
    categories: GADGET_CATALOGUE,
    pages: ['terms', 'privacy', 'refund', 'shipping', 'contact'],
    contact: { email: 'pari@speedy-stripe.demo', phone: '90000 00188', address: '' },
  },
];

const PAGE_INFO = {
  terms: ['terms.html', 'Terms and conditions'],
  privacy: ['privacy.html', 'Privacy policy'],
  refund: ['refund.html', 'Refund and cancellation'],
  shipping: ['shipping.html', 'Shipping and delivery'],
  pricing: ['pricing.html', 'Pricing'],
  contact: ['contact.html', 'Contact us'],
};

function layout(site, title, heading, body) {
  const footerLinks = site.pages.map((p) => `<a href="${PAGE_INFO[p][0]}">${PAGE_INFO[p][1]}</a>`).join('\n      ');
  return `<!doctype html>
<html lang="en" data-demo-site="${site.slug}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | ${site.name}</title>
<style>
  body { margin: 0; font-family: Georgia, 'Times New Roman', serif; color: #1f2430; background: #fbfaf7; line-height: 1.55; }
  .ribbon { background: #1f2430; color: #fff; font: 12px Arial, sans-serif; text-align: center; padding: 5px; }
  header { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 28px; padding: 18px 32px; border-bottom: 3px solid ${site.colour}; background: #fff; }
  .brand { font-size: 26px; font-weight: bold; color: ${site.colour}; text-decoration: none; }
  nav a { margin-right: 18px; color: #1f2430; font: 15px Arial, sans-serif; }
  main { max-width: 820px; margin: 0 auto; padding: 28px 32px 48px; }
  h1 { font-size: 34px; margin: 0 0 12px; }
  h2 { font-size: 22px; margin: 32px 0 10px; color: ${site.colour}; }
  .item { display: grid; grid-template-columns: 72px 1fr auto; gap: 16px; align-items: center; padding: 12px 0; border-bottom: 1px solid #e6e2d8; }
  .swatch { width: 72px; height: 72px; border-radius: 8px; background: ${site.colour}; opacity: .28; }
  .price { font: bold 17px Arial, sans-serif; white-space: nowrap; }
  .item h3 { margin: 0 0 2px; font-size: 18px; }
  .item p { margin: 0; color: #555b69; font-size: 15px; }
  footer { border-top: 1px solid #e6e2d8; padding: 18px 32px; font: 13px Arial, sans-serif; color: #555b69; }
  footer a { margin-right: 16px; color: #555b69; }
</style>
</head>
<body>
<div class="ribbon">Fake website bundled with the KYC Desk demo. Not a real shop. Nothing can be bought here.</div>
<header>
  <a class="brand" href="index.html">${site.name}</a>
  <nav>
    <a href="products.html">${site.productsLabel}</a>
    <a href="about.html">About</a>
    ${site.pages.includes('contact') ? '<a href="contact.html">Contact us</a>' : ''}
  </nav>
</header>
<main>
<h1>${heading}</h1>
${body}
</main>
<footer>
  <nav>
      ${footerLinks}
  </nav>
  <p>${site.name}. An invented business for a software demo.</p>
</footer>
</body>
</html>
`;
}

const rupees = (n) => '&#8377;' + n.toLocaleString('en-IN');

function productsBody(site) {
  return site.categories
    .map((cat) => `<h2>${cat.name}</h2>\n` + cat.items
      .map(([name, price, text]) => `<div class="item"><div class="swatch"></div><div><h3>${name}</h3><p>${text}</p></div><div class="price">${rupees(price)}</div></div>`)
      .join('\n'))
    .join('\n');
}

function pageBody(site, kind) {
  const n = site.name;
  const sells = site.categories.map((c) => c.name.toLowerCase()).slice(0, 3).join(', ');
  switch (kind) {
    case 'terms':
      return `<p>These terms apply to every order placed with ${n}.</p>
<h2>Orders</h2><p>An order is confirmed when payment is received. ${n} sells ${sells}. We may cancel an order we cannot fulfil and will refund it in full.</p>
<h2>Prices</h2><p>All prices are in Indian rupees and include taxes unless stated otherwise.</p>
<h2>Disputes</h2><p>Any dispute is subject to the courts of Demopur.</p>`;
    case 'privacy':
      return `<p>${n} collects only what is needed to deliver your order: your name, address, phone number and email.</p>
<h2>What we do with it</h2><p>We use your details to deliver ${sells} to you and to answer your questions. We do not sell your details to anyone.</p>
<h2>Payments</h2><p>Card and bank details are handled by our payment partner. ${n} never sees or stores them.</p>`;
    case 'refund':
      return `<p>Changed your mind? Tell ${n} within 7 days of delivery.</p>
<h2>Refunds</h2><p>Unused items can be returned for a full refund. Refunds reach the original payment method within 5 to 7 working days.</p>
<h2>Cancellation</h2><p>An order can be cancelled free of charge any time before it is dispatched.</p>`;
    case 'shipping':
      return `<p>${n} dispatches within 2 working days.</p>
<h2>Delivery times</h2><p>Delivery takes 3 to 6 working days anywhere in India. You get a tracking link by message.</p>
<h2>Charges</h2><p>Delivery is free on orders above ${rupees(999)}. Below that we charge ${rupees(60)}.</p>`;
    case 'pricing':
      return `<p>Prices at ${n} are fixed and shown on each product. Bulk orders for cafes and offices get the rates below.</p>
<h2>Bulk rates</h2><p>10 to 49 pieces: 10% off. 50 pieces and above: 18% off. Write to us for a quote.</p>`;
    case 'contact': {
      const c = site.contact;
      return `<p>We answer messages between 10 am and 6 pm, Monday to Saturday.</p>
<h2>Write or call</h2>
<p>Email: ${c.email}</p>
${c.phone ? `<p>Phone: ${c.phone}</p>` : ''}
${c.address ? `<h2>Address</h2><p>${c.address}</p>` : ''}`;
    }
  }
}

export function writeDemoSites(outDir) {
  rmSync(outDir, { recursive: true, force: true });
  for (const site of SITES) {
    const dir = join(outDir, site.slug);
    mkdirSync(dir, { recursive: true });
    const first = site.categories[0];
    writeFileSync(join(dir, 'index.html'), layout(site, 'Home', site.tagline,
      `<p>${site.about}</p>\n<h2>Popular right now</h2>\n` +
      first.items.slice(0, 2).map(([name, price, text]) => `<div class="item"><div class="swatch"></div><div><h3>${name}</h3><p>${text}</p></div><div class="price">${rupees(price)}</div></div>`).join('\n') +
      `\n<p><a href="products.html">See everything in the ${site.productsLabel.toLowerCase()}</a></p>`));
    writeFileSync(join(dir, 'products.html'), layout(site, site.productsLabel, site.productsLabel, productsBody(site)));
    writeFileSync(join(dir, 'about.html'), layout(site, 'About', `About ${site.name}`, `<p>${site.about}</p>`));
    for (const kind of site.pages) {
      writeFileSync(join(dir, PAGE_INFO[kind][0]), layout(site, PAGE_INFO[kind][1], PAGE_INFO[kind][1], pageBody(site, kind)));
    }
  }
  return SITES.length;
}
