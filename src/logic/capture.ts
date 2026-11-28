// Website capture (a simulated crawl).
//
// The demo has no server, so it cannot visit real websites. Instead a few small fake
// merchant sites are bundled with the app under public/demo-sites/<slug>/.
// When a merchant enters a demo-site address (https://<slug>.demo), the app reads
// those bundled pages, follows the links between them and keeps a snapshot of each page.
//
// Capture sits behind the CaptureProvider interface so a real crawler could be
// plugged in later without touching the rest of the app.

import type { Capture, PageKind, PageSnapshot } from '../types.ts';

export interface CaptureProvider {
  name: string;
  canCapture(websiteUrl: string): boolean;
  capture(websiteUrl: string, now: string): Promise<Capture>;
}

export const MAX_PAGES = 15;
export const NOT_CAPTURED_NOTE = 'Not captured: live crawling is off in the demo';

// ---------- Working out which page is which ----------

// Words that give a page away. Checked in this order; the first match wins.
const PAGE_WORDS: [PageKind, string[]][] = [
  ['terms', ['terms', 'conditions']],
  ['privacy', ['privacy']],
  ['refund', ['refund', 'cancellation', 'returns']],
  ['shipping', ['shipping', 'delivery']],
  ['pricing', ['pricing', 'price list', 'plans', 'fees']],
  ['contact', ['contact', 'get in touch', 'reach us']],
  ['products', ['product', 'shop', 'catalogue', 'catalog', 'services', 'collection', 'menu', 'store']],
];

// Decides the kind of a page from its address, its main heading
// and the text of the links that point to it.
// The page title is not used: it usually repeats the shop's name, and a shop
// called "Tea Shop" would make every page look like the products page.
export function classifyPage(page: { path: string; heading: string; linkTexts: string[] }): PageKind | 'other' {
  const clues = `${page.path} ${page.linkTexts.join(' ')} ${page.heading}`.toLowerCase();
  for (const [kind, words] of PAGE_WORDS) {
    if (words.some((word) => clues.includes(word))) return kind;
  }
  return 'other';
}

// ---------- Demo-site provider ----------

// "https://teapot-tales.demo/terms.html" -> "teapot-tales"
// Also accepts an address that contains /demo-sites/teapot-tales/.
export function demoSiteSlug(websiteUrl: string): string | undefined {
  const text = websiteUrl.trim().toLowerCase();
  const inPath = text.match(/demo-sites\/([a-z0-9-]+)/);
  if (inPath) return inPath[1];
  const host = text.replace(/^https?:\/\//, '').split('/')[0];
  return host.endsWith('.demo') ? host.slice(0, -'.demo'.length) : undefined;
}

interface ParsedPage {
  title: string;
  heading: string;
  headings: string[];
  text: string;
  links: { file: string; text: string }[];
}

// Reads one HTML page: title, headings, visible text and links to other pages of the same site.
function parsePage(html: string): ParsedPage {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const tidy = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
  const links: { file: string; text: string }[] = [];
  doc.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href') ?? '';
    // Internal links in the demo sites are plain file names like "terms.html".
    if (/^[a-z0-9-]+\.html$/i.test(href)) links.push({ file: href, text: tidy(a.textContent) });
  });
  return {
    title: tidy(doc.querySelector('title')?.textContent),
    heading: tidy(doc.querySelector('h1')?.textContent),
    headings: Array.from(doc.querySelectorAll('h2')).map((h) => tidy(h.textContent)),
    text: tidy(doc.querySelector('main')?.textContent ?? doc.body?.textContent),
    links,
  };
}

export const demoSiteProvider: CaptureProvider = {
  name: 'Bundled demo sites',
  canCapture: (websiteUrl) => demoSiteSlug(websiteUrl) !== undefined,

  async capture(websiteUrl, now) {
    const slug = demoSiteSlug(websiteUrl)!;
    const folder = `demo-sites/${slug}/`;
    const pages: PageSnapshot[] = [];
    const linkTexts = new Map<string, string[]>(); // file -> texts of links pointing to it
    const seen = new Set(['index.html']);

    // Reads one page. Returns '' when it is missing or is not a bundled demo page.
    async function load(file: string): Promise<string> {
      try {
        const response = await fetch(new URL(folder + file, document.baseURI));
        const html = response.ok ? await response.text() : '';
        // Every bundled demo page carries this marker. Anything else is not a demo page.
        return html.includes('data-demo-site') ? html : '';
      } catch {
        return '';
      }
    }

    // Reads the site one layer at a time: the home page, then every page it links to
    // (all fetched together, so the wait is one round trip per layer, not per page),
    // then the pages those link to, and so on. Results are handled in the order the
    // links were found, so the page list comes out the same on every run.
    let layer = ['index.html'];
    while (layer.length > 0 && pages.length < MAX_PAGES) {
      const htmls = await Promise.all(layer.map(load));
      const nextLayer: string[] = [];
      for (let i = 0; i < layer.length && pages.length < MAX_PAGES; i++) {
        const file = layer[i];
        const html = htmls[i];
        if (!html) continue;
        const parsed = parsePage(html);
        for (const link of parsed.links) {
          linkTexts.set(link.file, [...(linkTexts.get(link.file) ?? []), link.text]);
          if (!seen.has(link.file)) {
            seen.add(link.file);
            nextLayer.push(link.file);
          }
        }
        const isHome = file === 'index.html';
        pages.push({
          url: `https://${slug}.demo/${isHome ? '' : file}`,
          openUrl: folder + file,
          kind: isHome ? 'home' : 'other', // decided below, once all link texts are known
          title: parsed.title,
          heading: parsed.heading,
          headings: parsed.headings,
          excerpt: parsed.text.slice(0, 260),
          text: parsed.text.slice(0, 4000),
          capturedAt: now,
        });
      }
      layer = nextLayer;
    }

    if (pages.length === 0) {
      return { status: 'unreachable', note: 'The website did not respond', pages: [], capturedAt: now };
    }
    for (const page of pages) {
      if (page.kind === 'home') continue;
      const file = page.openUrl.slice(folder.length);
      page.kind = classifyPage({ path: file, heading: page.heading, linkTexts: linkTexts.get(file) ?? [] });
    }
    return { status: 'captured', note: `Captured ${pages.length} page(s) from the bundled demo site`, pages, capturedAt: now };
  },
};

// The list of providers. A real crawler would be added here.
const PROVIDERS: CaptureProvider[] = [demoSiteProvider];

// Captures a website with the first provider that can handle it.
// Any other address is kept as a link and marked "Not captured".
export async function captureWebsite(websiteUrl: string, now: string): Promise<Capture> {
  const provider = PROVIDERS.find((p) => p.canCapture(websiteUrl));
  if (!provider) return { status: 'not_captured', note: NOT_CAPTURED_NOTE, pages: [], capturedAt: now };
  return provider.capture(websiteUrl, now);
}
