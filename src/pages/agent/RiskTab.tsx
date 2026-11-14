// The Risk tab of a case, and the website checks panel (also shown on the Website tab).

import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Case } from '../../types.ts';
import { PAGE_LABEL } from '../../logic/items.ts';
import { SIMILAR_WEBSITE_PERCENT } from '../../logic/links.ts';
import type { Assessment } from '../../logic/risk.ts';
import type { WebsiteChecks } from '../../logic/websiteChecks.ts';
import { CheckLine, formatDateTime, Panel } from '../../ui/kit.tsx';

export function WebsiteChecksPanel({ c, checks, action }: { c: Case; checks: WebsiteChecks; action?: ReactNode }) {
  const capture = c.app.capture;
  if (!checks.hasWebsite) {
    return (
      <Panel title="Website checks">
        <p className="text-sm text-ink-soft">No website was given{c.app.appLink ? ' (app-only merchant)' : ''}. There is nothing to check.</p>
      </Panel>
    );
  }
  if (!checks.captured) {
    return (
      <Panel title="Website checks" action={action}>
        <CheckLine ok={false}>{capture?.note ?? 'The website has not been captured'}</CheckLine>
        <p className="mt-2 text-sm text-ink-soft">
          The checks below only run on captured sites. Open{' '}
          <a href={c.app.websiteUrl} target="_blank" rel="noreferrer" className="font-semibold text-stamp underline">{c.app.websiteUrl}</a>{' '}
          in a new tab and review it by hand. Policy pages are counted from the links the merchant gave:{' '}
          {checks.policyMissing.length === 0 ? 'all given.' : `${checks.policyMissing.length} not given.`}
        </p>
      </Panel>
    );
  }
  const lookalikes = checks.similar.filter((s) => s.percent >= SIMILAR_WEBSITE_PERCENT);
  return (
    <Panel title="Website checks" action={action}>
      <div className="grid gap-x-8 gap-y-1.5 md:grid-cols-2">
        <CheckLine ok={checks.reachable}>Website reachable. {capture?.pages.length} page(s) captured on {formatDateTime(capture?.capturedAt)}</CheckLine>
        <CheckLine ok={checks.contactDetailsFound}>{checks.contactDetailsFound ? 'Contact details (email or phone) found' : 'No email or phone number found on the site'}</CheckLine>
        <CheckLine ok={checks.policyMissing.length === 0}>
          {checks.policyMissing.length === 0
            ? 'All policy pages present (terms, privacy, refund, contact)'
            : `Missing: ${checks.policyMissing.map((kind) => PAGE_LABEL[kind].replace(' page', '')).join(', ')}`}
        </CheckLine>
        <CheckLine ok={checks.restrictedHits.length === 0}>
          {checks.restrictedHits.length === 0
            ? 'No restricted keywords found'
            : `Restricted wording found: ${[...new Set(checks.restrictedHits.map((h) => `“${h.keyword}”`))].join(', ')}`}
        </CheckLine>
        <CheckLine ok={checks.productCategories.length <= 4}>
          {checks.productCategories.length} product categor{checks.productCategories.length === 1 ? 'y' : 'ies'}
          {checks.productCategories.length > 0 && `: ${checks.productCategories.join(', ')}`}
        </CheckLine>
        <CheckLine ok={lookalikes.length === 0}>
          {lookalikes.length === 0
            ? `No look-alike sites. Closest match: ${checks.similar[0] ? `${checks.similar[0].name} at ${checks.similar[0].percent}%` : 'none'}`
            : <>Text is nearly identical to {lookalikes.map((s, i) => (
                <span key={s.caseId}>{i > 0 && ', '}<Link to={`/agent/case/${s.caseId}?tab=risk`} className="font-semibold text-stamp underline">{s.name}</Link> ({s.percent}%)</span>
              ))}</>}
        </CheckLine>
      </div>
      {checks.restrictedHits.length > 0 && (
        <ul className="mt-3 list-disc pl-5 text-[13px] text-ink-soft">
          {checks.restrictedHits.map((hit, i) => <li key={i}>“{hit.keyword}” on {hit.pageUrl}</li>)}
        </ul>
      )}
    </Panel>
  );
}

export function RiskTab({ assessment }: { c: Case; assessment: Assessment }) {
  return (
    <Panel title="Risk">
      <p className="text-sm text-ink-soft">Score so far: {assessment.result.score}. The full risk tab arrives in phase 5.</p>
    </Panel>
  );
}
