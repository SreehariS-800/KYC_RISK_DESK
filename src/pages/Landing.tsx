// The first screen: what the demo is and three ways in.

import { Link, useNavigate } from 'react-router-dom';
import { createDraft, useStore } from '../storage/store.ts';
import { Button, CaseStamp, Stamp } from '../ui/kit.tsx';
import { ENTITY_LABEL } from '../logic/items.ts';

// Wobbly Ladder: the seeded case where a risk rule fires, so the Risk tab has something to show.
export const SAMPLE_CASE_ID = 'KYC-1005';
export const CODE_URL = 'https://github.com/SreehariS-800/KYC_RISK_DESK';

export function Landing() {
  const navigate = useNavigate();
  const { cases } = useStore();
  const sample = cases.find((c) => c.id === SAMPLE_CASE_ID) ?? cases[0];

  function startAsMerchant() {
    const draft = createDraft();
    navigate(`/merchant/apply/${draft.id}`);
  }

  return (
    <div className="grid gap-10 py-6 lg:grid-cols-[1.15fr_1fr] lg:items-start">
      <div>
        <h1 className="max-w-xl text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
          One merchant application, seen from both sides of the desk.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-ink-soft">
          This is a working model of the onboarding (KYC) desk a small payment aggregator in India would run. You
          apply as a merchant, then cross over and review your own application as the onboarding agent.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Button variant="primary" size="lg" onClick={startAsMerchant}>Start as a merchant</Button>
          <Link to="/agent"><Button size="lg">Open the agent desk</Button></Link>
          {sample && (
            <Link to={`/agent/case/${sample.id}?tab=risk`}><Button size="lg">Open a sample case</Button></Link>
          )}
        </div>

        <ol className="mt-10 max-w-xl space-y-4">
          {[
            ['Apply', 'Pick a sample merchant and the form fills itself: identity, documents, website, bank account.'],
            ['Review', 'Cross to the agent desk. Check each item against its evidence, then approve it or reject it with a reason.'],
            ['Activate', 'Read the risk score, switch on products, and cross back to see the merchant’s approved screen and email.'],
          ].map(([title, text], i) => (
            <li key={title} className="flex gap-4">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-stamp text-sm font-extrabold text-stamp">
                {i + 1}
              </span>
              <p><strong>{title}.</strong> <span className="text-ink-soft">{text}</span></p>
            </li>
          ))}
        </ol>

        <p className="mt-10 max-w-xl border-t border-line pt-4 text-sm text-ink-soft">
          Designed by Sreehari S, a merchant onboarding analyst, as a portfolio project. Built from public information only,
          with Claude Code writing the software.{' '}
          <a href={CODE_URL} target="_blank" rel="noreferrer" className="font-semibold text-stamp underline">See the code on GitHub</a>
        </p>
      </div>

      {/* A case file, stamped: the most recognisable thing on a KYC desk. */}
      <div className="relative rounded-lg border border-line bg-sheet p-6 shadow-[6px_6px_0_0_var(--color-line)]">
        <p className="text-sm text-ink-soft">On the desk right now</p>
        <ul className="mt-3 divide-y divide-line">
          {cases.filter((c) => c.status !== 'draft').slice(0, 7).map((c) => (
            <li key={c.id}>
              <Link to={`/agent/case/${c.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-paper">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{c.app.brandName || c.app.legalName}</span>
                  <span className="block text-[13px] text-ink-soft">
                    <span className="id-text">{c.id}</span>, {ENTITY_LABEL[c.app.entityType]}
                  </span>
                </span>
                <CaseStamp status={c.status} />
              </Link>
            </li>
          ))}
        </ul>
        <div className="pointer-events-none absolute -right-3 -top-4 bg-sheet">
          <Stamp tone="text-stamp" large>Synthetic</Stamp>
        </div>
        <p className="mt-4 text-[13px] text-ink-soft">
          Every name, PAN, bank account and website here is invented. No server, no sign-in: the data stays in this browser.
        </p>
      </div>
    </div>
  );
}
