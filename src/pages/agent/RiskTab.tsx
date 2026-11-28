// The Risk tab of a case, and the website checks panel (also shown on the Website tab).

import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FEE_RATE_PERCENT } from '../../config/index.ts';
import type { Case } from '../../types.ts';
import { setRiskReview } from '../../logic/caseActions.ts';
import { SIGNAL_NAMES } from '../../logic/signalNames.ts';
import { now, updateCase } from '../../storage/store.ts';
import { PAGE_LABEL } from '../../logic/items.ts';
import { SIMILAR_WEBSITE_PERCENT } from '../../logic/links.ts';
import type { Assessment } from '../../logic/risk.ts';
import type { WebsiteChecks } from '../../logic/websiteChecks.ts';
import { BandStamp, Button, CheckLine, Facts, formatDateTime, formatRupees, Panel, Stamp, TextArea } from '../../ui/kit.tsx';
import { RegistryFacts } from './Evidence.tsx';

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

// The "Risk reviewed" tick box. A note is mandatory.
function RiskReview({ c, locked }: { c: Case; locked: boolean }) {
  const [note, setNote] = useState(c.riskReview.note);
  if (c.riskReview.reviewed) {
    return (
      <div className="space-y-2">
        <CheckLine ok>Risk reviewed</CheckLine>
        <p className="rounded-md border border-line bg-paper p-2.5 text-sm">“{c.riskReview.note}”</p>
        {!locked && (
          <Button size="sm" onClick={() => updateCase(c.id, (old) => setRiskReview(old, false, old.riskReview.note, now()))}>Clear the review</Button>
        )}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-sm text-ink-soft">Read the score, the fired rules and the linked merchants, then record what you concluded. Activation stays blocked until this is ticked.</p>
      <TextArea rows={2} value={note} disabled={locked} placeholder="Your conclusion (mandatory)" aria-label="Risk review note" onChange={(e) => setNote(e.target.value)} />
      <label className={`flex items-center gap-2 text-sm font-semibold ${locked || !note.trim() ? 'text-ink-soft' : ''}`}>
        <input
          type="checkbox"
          className="h-4 w-4 accent-stamp"
          checked={false}
          disabled={locked || !note.trim()}
          onChange={() => updateCase(c.id, (old) => setRiskReview(old, true, note.trim(), now()))}
        />
        Risk reviewed
      </label>
      {!note.trim() && !locked && <p className="text-[13px] text-ink-soft">Write a note to enable the tick box.</p>}
    </div>
  );
}

export function RiskTab({ c, assessment }: { c: Case; assessment: Assessment }) {
  const { result, signals, links, checks } = assessment;
  const locked = c.status !== 'submitted' && c.status !== 'resubmitted';
  const registry = c.app.entityType === 'company' ? c.app.cin.result : c.app.entityType === 'llp' ? c.app.llpin.result : undefined;
  const transactions = c.app.avgTicket > 0 ? Math.round(c.app.monthlyVolume / c.app.avgTicket) : 0;

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
        <Panel title="Score">
          <p className="text-6xl font-extrabold tabular-nums leading-none">{result.score}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <BandStamp band={result.band} />
            {result.hardStop && <Stamp tone="text-no">Hard stop</Stamp>}
          </div>
          <p className="mt-3 text-[13px] text-ink-soft">The score is the total points of the rules that fired. {result.hardStop ? 'A hard-stop rule fired, so activation is blocked.' : 'No hard-stop rule fired.'}</p>
        </Panel>
        <Panel title={`Fired rules (${result.fired.length})`}>
          {result.fired.length === 0 ? (
            <p className="text-sm text-ink-soft">No rule fired for this case.</p>
          ) : (
            <ul className="divide-y divide-line">
              {result.fired.map((rule) => (
                <li key={rule.id} className="grid gap-x-4 gap-y-0.5 py-2.5 text-sm first:pt-0 sm:grid-cols-[1fr_auto]">
                  <p className="font-bold"><span className="id-text mr-1.5 text-ink-soft">{rule.id}</span>{rule.name}</p>
                  <p className="font-bold tabular-nums">+{rule.points}{rule.hard_stop && <span className="ml-2 text-no">hard stop</span>}</p>
                  <p className="sm:col-span-2">{rule.flag}</p>
                  {rule.suggested_action && <p className="text-ink-soft sm:col-span-2">Suggested: {rule.suggested_action}</p>}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[13px] text-ink-soft">Rules live in src/config/rules.yaml. <Link to="/risk/rules" className="font-semibold text-stamp underline">Edit the rules</Link></p>
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Risk reviewed"><RiskReview c={c} locked={locked} /></Panel>
        <Panel title="Expected revenue">
          <Facts
            rows={[
              ['Declared monthly volume', formatRupees(c.app.monthlyVolume)],
              ['Average ticket', formatRupees(c.app.avgTicket)],
              ['Implied transactions', `${transactions.toLocaleString('en-IN')} a month`],
              [`Estimated fee income (${FEE_RATE_PERCENT}%)`, `${formatRupees((c.app.monthlyVolume * FEE_RATE_PERCENT) / 100)} a month`],
            ]}
          />
          <p className="mt-2 text-[13px] text-ink-soft">The fee rate is set in src/config/products.yaml.</p>
        </Panel>
      </div>

      <Panel title={`Linked merchants (${links.length})`}>
        {links.length === 0 ? (
          <p className="text-sm text-ink-soft">No other merchant shares this bank account, phone, email, address or website text.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {links.map((link) => (
              <li key={link.caseId} className="flex flex-wrap items-baseline gap-x-3">
                <Link to={`/agent/case/${link.caseId}?tab=risk`} className="font-bold text-stamp underline">{link.name}</Link>
                <span className="id-text text-ink-soft">{link.caseId}</span>
                <span>{link.reasons.join(', ')}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <WebsiteChecksPanel c={c} checks={checks} />

      {registry?.found && (
        <Panel title="Registry snapshot">
          <RegistryFacts r={registry} peopleLabel={c.app.entityType === 'company' ? 'Directors' : 'Partners'} />
          <p className="mt-2 text-[13px] text-ink-soft">Simulated record from the test data.</p>
        </Panel>
      )}

      <Panel title="All signals">
        <dl className="grid gap-x-8 text-sm sm:grid-cols-2">
          {SIGNAL_NAMES.map((name) => (
            <div key={name} className="flex justify-between gap-3 border-b border-line py-1.5">
              <dt className="id-text font-medium text-ink-soft">{name}</dt>
              <dd className="font-bold">{String(signals[name])}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[13px] text-ink-soft">Rules may only use these names. How each one is worked out is in src/logic/signals.ts.</p>
      </Panel>
    </div>
  );
}
