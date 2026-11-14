// The agent's case page: header with case actions, then tabs.
// Every review item is drawn as evidence on the left and decision buttons on the right.

import { useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { REJECT_REASONS, rejectReasonLabel } from '../../config/index.ts';
import type { Case, ItemState } from '../../types.ts';
import { captureWebsite } from '../../logic/capture.ts';
import {
  canSendBack, decideItem, markEmptyOptionalNotRequired, raiseCustomRequest, recordCapture, rejectApplication, sendBack,
} from '../../logic/caseActions.ts';
import { ENTITY_LABEL, ITEM_STATUS_LABEL, listItems, type ItemDef, type ItemTab } from '../../logic/items.ts';
import { assessAll } from '../../logic/risk.ts';
import { now, updateCase, useCase, useStore } from '../../storage/store.ts';
import {
  BandStamp, Button, CaseStamp, Facts, Field, formatDate, formatDateTime, ItemStamp, Panel, Select, TextArea,
} from '../../ui/kit.tsx';
import { Evidence } from './Evidence.tsx';
import { RiskTab, WebsiteChecksPanel } from './RiskTab.tsx';
import { ActivationTab } from './ActivationTab.tsx';

const TABS: [string, string][] = [
  ['overview', 'Overview'],
  ['identity', 'Identity and documents'],
  ['website', 'Website and app'],
  ['business', 'Business'],
  ['bank', 'Bank'],
  ['risk', 'Risk'],
  ['activation', 'Activation'],
  ['log', 'Activity log'],
];

// Decisions can be made while the case is with the agent (Submitted or Resubmitted).
export function isLocked(c: Case): boolean {
  return c.status !== 'submitted' && c.status !== 'resubmitted';
}

// The reason + note form used to reject an item or a whole application.
function RejectForm({ title, confirm, onConfirm, onCancel }: { title: string; confirm: string; onConfirm: (reasonCode: string, note: string) => void; onCancel: () => void }) {
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  return (
    <div className="space-y-2 rounded-md border border-no/40 bg-no-soft p-3">
      <p className="text-sm font-bold text-no">{title}</p>
      <Field label="Reason">
        <Select value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="">Choose a reason</option>
          {REJECT_REASONS.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}
        </Select>
      </Field>
      <Field label="Note to the merchant" hint="The merchant sees the reason and this note.">
        <TextArea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="flex gap-2">
        <Button variant="danger" size="sm" disabled={!reason || !note.trim()} onClick={() => onConfirm(reason, note.trim())}>{confirm}</Button>
        <Button size="sm" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}

function ItemRow({ c, def }: { c: Case; def: ItemDef }) {
  const [rejecting, setRejecting] = useState(false);
  const state: ItemState = c.items[def.key] ?? { status: 'not_provided', history: [] };
  const locked = isLocked(c);
  const mccMissing = def.key === 'mcc' && (!c.mcc || !c.npciMcc);
  const decide = (status: 'approved' | 'not_required') => updateCase(c.id, (old) => decideItem(old, def.key, { status }, now()));

  return (
    <article className="grid gap-4 border-t border-line p-4 first:border-t-0 lg:grid-cols-[1fr_230px]">
      <div className="min-w-0">
        <h3 className="mb-2 font-bold">
          {def.label}
          {def.optional && <span className="ml-2 text-[13px] font-normal text-ink-soft">Optional</span>}
        </h3>
        <Evidence c={c} itemKey={def.key} locked={locked} />
      </div>
      <div className="space-y-2.5">
        <div><ItemStamp status={state.status} /></div>
        {state.status === 'rejected' && (
          <p className="text-[13px]">
            <span className="font-semibold text-no">{rejectReasonLabel(state.reasonCode)}.</span> {state.note}
            {state.fixed && <span className="block text-ink-soft">Merchant has marked this fixed, not yet resubmitted.</span>}
          </p>
        )}
        {!locked && !rejecting && (
          <div className="flex flex-wrap gap-1.5">
            <Button variant="ok" size="sm" disabled={mccMissing || state.status === 'approved'} onClick={() => decide('approved')}>Approve</Button>
            {!def.agentOnly && (
              <>
                <Button size="sm" disabled={state.status === 'not_required'} onClick={() => decide('not_required')}>Not required</Button>
                <Button variant="danger" size="sm" onClick={() => setRejecting(true)}>Reject</Button>
              </>
            )}
          </div>
        )}
        {mccMissing && !locked && <p className="text-[13px] text-ink-soft">Choose both codes to approve.</p>}
        {rejecting && (
          <RejectForm
            title={`Reject: ${def.label}`}
            confirm="Reject item"
            onCancel={() => setRejecting(false)}
            onConfirm={(reasonCode, note) => {
              updateCase(c.id, (old) => decideItem(old, def.key, { status: 'rejected', reasonCode, note }, now()));
              setRejecting(false);
            }}
          />
        )}
        {state.history.length > 0 && (
          <details className="text-[13px] text-ink-soft">
            <summary className="cursor-pointer">History ({state.history.length})</summary>
            <ol className="mt-1 space-y-0.5">
              {state.history.map((h, i) => (
                <li key={i}>{formatDateTime(h.at)}, {h.actor}: {ITEM_STATUS_LABEL[h.status]}{h.note ? ` (${h.note})` : ''}</li>
              ))}
            </ol>
          </details>
        )}
      </div>
    </article>
  );
}

function ItemList({ c, tab, title }: { c: Case; tab: ItemTab; title: string }) {
  const defs = listItems(c).filter((def) => def.tab === tab);
  if (defs.length === 0) return null;
  // A shortcut for the demo: approve everything on this tab that is waiting as Submitted.
  const waiting = defs.filter((def) => c.items[def.key]?.status === 'submitted' && !(def.key === 'mcc' && (!c.mcc || !c.npciMcc)));
  return (
    <section className="rounded-lg border border-line bg-sheet">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
        <h2 className="text-[15px] font-bold">{title}</h2>
        {!isLocked(c) && waiting.length > 1 && (
          <Button
            variant="ok"
            size="sm"
            onClick={() => updateCase(c.id, (old) => waiting.reduce((acc, def) => decideItem(acc, def.key, { status: 'approved' }, now()), old))}
          >
            Approve all {waiting.length} submitted items
          </Button>
        )}
      </header>
      {defs.map((def) => <ItemRow key={def.key} c={c} def={def} />)}
    </section>
  );
}

function Overview({ c, goTo }: { c: Case; goTo: (tab: string) => void }) {
  const [message, setMessage] = useState('');
  const defs = listItems(c);
  const locked = isLocked(c);
  const tabsWithItems: [ItemTab, string][] = [['identity', 'Identity and documents'], ['website', 'Website and app'], ['business', 'Business'], ['bank', 'Bank'], ['other', 'Other requests']];
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Application">
          <Facts
            rows={[
              ['Legal name', c.app.legalName],
              ['Brand name', c.app.brandName],
              ['Entity type', ENTITY_LABEL[c.app.entityType]],
              ['Contact', `${c.app.email}, ${c.app.phone}`],
              ['Submitted', formatDateTime(c.submittedAt)],
              ['Resubmitted', c.resubmissionCount > 0 ? `${c.resubmissionCount} time(s)` : 'Never'],
              ['Decided', formatDateTime(c.decidedAt)],
            ]}
          />
        </Panel>
        <Panel title="Review progress">
          <ul className="space-y-2 text-sm">
            {tabsWithItems.map(([tab, label]) => {
              const inTab = defs.filter((d) => d.tab === tab);
              if (inTab.length === 0) return null;
              const decided = inTab.filter((d) => ['approved', 'not_required'].includes(c.items[d.key]?.status ?? '')).length;
              const rejected = inTab.filter((d) => c.items[d.key]?.status === 'rejected').length;
              return (
                <li key={tab} className="flex items-center justify-between gap-3">
                  <button type="button" className="font-semibold text-stamp underline" onClick={() => goTo(tab === 'other' ? 'overview' : tab)}>{label}</button>
                  <span>
                    {decided} of {inTab.length} cleared
                    {rejected > 0 && <span className="ml-2 font-semibold text-no">{rejected} rejected</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      <Panel title="Ask the merchant for something else">
        <p className="mb-2 text-sm text-ink-soft">
          Write a request in your own words, for example “Add a contact number to your website”. It becomes a review item, and the merchant can reply with text, a link or a file.
        </p>
        <TextArea rows={2} value={message} disabled={locked} placeholder="Type the request" onChange={(e) => setMessage(e.target.value)} />
        <Button
          className="mt-2"
          disabled={locked || !message.trim()}
          onClick={() => {
            updateCase(c.id, (old) => raiseCustomRequest(old, message.trim(), now()));
            setMessage('');
          }}
        >
          Raise request
        </Button>
        {locked && <p className="mt-2 text-[13px] text-ink-soft">Requests can be raised while the case is with you (Submitted or Resubmitted).</p>}
      </Panel>
      <ItemList c={c} tab="other" title="Other requests" />

      <Panel title={`Emails generated for the merchant (${c.emails.length})`}>
        <ul className="space-y-1 text-sm">
          {c.emails.map((email) => (
            <li key={email.id}><span className="text-ink-soft">{formatDateTime(email.at)}</span> {email.subject}</li>
          ))}
        </ul>
        <p className="mt-2 text-[13px] text-ink-soft">Emails are never sent. They appear in the merchant’s inbox inside the demo.</p>
      </Panel>
    </div>
  );
}

function ActivityLog({ c }: { c: Case }) {
  const tone = { merchant: 'text-stamp', agent: 'text-ink', system: 'text-ink-soft' } as const;
  return (
    <Panel title="Activity log">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-ink-soft">
            <th className="py-1 pr-4 font-medium">Time</th>
            <th className="py-1 pr-4 font-medium">Actor</th>
            <th className="py-1 font-medium">What happened</th>
          </tr>
        </thead>
        <tbody>
          {[...c.log].reverse().map((entry, i) => (
            <tr key={i} className="border-t border-line align-top">
              <td className="whitespace-nowrap py-1.5 pr-4 text-ink-soft">{formatDateTime(entry.at)}</td>
              <td className={`py-1.5 pr-4 font-semibold capitalize ${tone[entry.actor]}`}>{entry.actor}</td>
              <td className="py-1.5">{entry.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

export function CasePage() {
  const { id } = useParams();
  const c = useCase(id);
  const { cases, rulesYaml } = useStore();
  const [params, setParams] = useSearchParams();
  const [rejectingCase, setRejectingCase] = useState(false);
  const [capturing, setCapturing] = useState(false);
  if (!c) return <Navigate to="/agent" replace />;

  const tab = params.get('tab') ?? 'overview';
  const goTo = (next: string) => setParams({ tab: next }, { replace: true });
  const locked = isLocked(c);
  const defs = listItems(c);
  const assessment = assessAll(cases, rulesYaml).get(c.id);
  const emptyOptional = defs.filter((d) => d.optional && !d.provided && c.items[d.key]?.status === 'not_provided').length;
  const waitingCount = (t: string) => defs.filter((d) => d.tab === t && ['submitted', 'rejected'].includes(c.items[d.key]?.status ?? '')).length;
  const merchantSees = c.status === 'action_required' || c.status === 'activated' || c.status === 'rejected';

  async function recapture() {
    if (!c) return;
    setCapturing(true);
    const capture = await captureWebsite(c.app.websiteUrl, now());
    updateCase(c.id, (old) => recordCapture(old, capture, now()));
    setCapturing(false);
  }

  return (
    <div>
      <p className="mb-2 text-sm"><Link to="/agent" className="font-semibold text-stamp underline">Back to the queue</Link></p>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{c.app.brandName || c.app.legalName || 'Not named yet'}</h1>
          <p className="mt-1 text-ink-soft">
            <span className="id-text">{c.id}</span>, {ENTITY_LABEL[c.app.entityType]}
            {c.app.brandName && c.app.legalName !== c.app.brandName ? `, legal name ${c.app.legalName}` : ''}
            {c.submittedAt ? `, submitted ${formatDate(c.submittedAt)}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {assessment && c.status !== 'draft' && <BandStamp band={assessment.result.band} />}
          <CaseStamp status={c.status} large />
        </div>
      </div>

      {c.status === 'draft' && (
        <p className="mb-4 rounded-lg border border-line bg-sheet p-3 text-sm text-ink-soft">
          The merchant has not submitted this application yet. Nothing can be decided until they do.
        </p>
      )}

      {merchantSees && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-stamp bg-stamp-soft p-3">
          <p className="text-sm font-semibold">
            {c.status === 'action_required' && 'Sent back. The merchant now sees the rejected items, your reasons and an email.'}
            {c.status === 'activated' && 'Activated. The merchant now sees the approved screen and an activation email.'}
            {c.status === 'rejected' && 'Rejected. The merchant now sees the decision and an email.'}
          </p>
          <Link to={`/merchant/case/${c.id}`} className="rounded-md bg-stamp px-4 py-2 text-sm font-extrabold text-white hover:bg-[#4a2170]">
            See the merchant side →
          </Link>
        </div>
      )}

      {!locked && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {emptyOptional > 0 && (
            <Button onClick={() => updateCase(c.id, (old) => markEmptyOptionalNotRequired(old, now()))}>
              Mark {emptyOptional} empty optional item(s) Not required
            </Button>
          )}
          <Button variant="primary" disabled={!canSendBack(c)} onClick={() => updateCase(c.id, (old) => sendBack(old, now()))}>
            Send back to merchant
          </Button>
          <Button variant="danger" onClick={() => setRejectingCase(true)}>Reject application</Button>
          {!canSendBack(c) && <span className="text-[13px] text-ink-soft">Send back unlocks when an item is rejected or a request is open.</span>}
        </div>
      )}
      {rejectingCase && (
        <div className="mb-4 max-w-xl">
          <RejectForm
            title="Reject the whole application. This is final."
            confirm="Reject application"
            onCancel={() => setRejectingCase(false)}
            onConfirm={(reasonCode, note) => {
              updateCase(c.id, (old) => rejectApplication(old, reasonCode, note, now()));
              setRejectingCase(false);
            }}
          />
        </div>
      )}

      <div role="tablist" aria-label="Case sections" className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(([key, label]) => {
          const count = waitingCount(key);
          return (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={tab === key}
              onClick={() => goTo(key)}
              className={`-mb-px shrink-0 border-b-[3px] px-3 py-2 text-sm font-semibold ${
                tab === key ? 'border-stamp text-stamp' : 'border-transparent text-ink-soft hover:text-ink'
              }`}
            >
              {label}
              {count > 0 && <span className="ml-1.5 rounded-full bg-stamp-soft px-1.5 py-0.5 text-[11px] text-stamp">{count}</span>}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && <Overview c={c} goTo={goTo} />}
      {tab === 'identity' && <ItemList c={c} tab="identity" title="Identity and documents" />}
      {tab === 'website' && (
        <div className="space-y-5">
          {assessment && c.app.websiteUrl && (
            <WebsiteChecksPanel
              c={c}
              checks={assessment.checks}
              action={
                <Button size="sm" disabled={capturing} onClick={recapture}>{capturing ? 'Capturing…' : 'Capture again'}</Button>
              }
            />
          )}
          <ItemList c={c} tab="website" title="Website and app" />
        </div>
      )}
      {tab === 'business' && <ItemList c={c} tab="business" title="Business" />}
      {tab === 'bank' && <ItemList c={c} tab="bank" title="Bank" />}
      {tab === 'risk' && assessment && <RiskTab c={c} assessment={assessment} />}
      {tab === 'activation' && assessment && <ActivationTab c={c} assessment={assessment} goTo={goTo} />}
      {tab === 'log' && <ActivityLog c={c} />}
    </div>
  );
}
