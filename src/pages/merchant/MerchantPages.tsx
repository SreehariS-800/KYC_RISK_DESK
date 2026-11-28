// Merchant-side screens other than the form:
// the list of applications, the "submitted" screen and the merchant dashboard.

import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { PRODUCTS, rejectReasonLabel } from '../../config/index.ts';
import type { Case, CustomRequest, DocRef, Email } from '../../types.ts';
import { replyCustomRequest, resubmit, resubmitBlockers } from '../../logic/caseActions.ts';
import { CASE_STATUS_LABEL, ENTITY_LABEL, listItems } from '../../logic/items.ts';
import { createDraft, now, updateCase, useCase, useStore } from '../../storage/store.ts';
import { Button, CaseStamp, Field, formatDate, formatDateTime, PageTitle, Panel, Stamp, TextArea, TextInput } from '../../ui/kit.tsx';
import { DocSlotInput, DocThumb } from '../../ui/docs.tsx';

function displayName(c: Case): string {
  return c.app.brandName || c.app.legalName || 'New application';
}

// ---------- /merchant : pick an application ----------

export function MerchantHome() {
  const { cases } = useStore();
  const navigate = useNavigate();
  const newestFirst = [...cases].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div>
      <PageTitle
        title="Merchant side"
        sub="Start a fresh application, or step into the shoes of any merchant below."
        right={
          <Button variant="primary" size="lg" onClick={() => navigate(`/merchant/apply/${createDraft().id}`)}>
            Start a new application
          </Button>
        }
      />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {newestFirst.map((c) => (
          <li key={c.id}>
            <Link
              to={c.status === 'draft' ? `/merchant/apply/${c.id}` : `/merchant/case/${c.id}`}
              className="block h-full rounded-lg border border-line bg-sheet p-4 hover:border-stamp"
            >
              <span className="flex items-start justify-between gap-2">
                <span className="font-bold">{displayName(c)}</span>
                <CaseStamp status={c.status} />
              </span>
              <span className="mt-1 block text-[13px] text-ink-soft">
                <span className="id-text">{c.id}</span>, {ENTITY_LABEL[c.app.entityType]}
              </span>
              <span className="mt-3 block text-sm font-semibold text-stamp">
                {c.status === 'draft' ? 'Continue the form' : c.status === 'action_required' ? 'Fix and resubmit' : 'Open dashboard'}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- An email, drawn as a letter ----------

function EmailLetter({ email, to, open = false }: { email: Email; to: string; open?: boolean }) {
  return (
    <details open={open} className="rounded-md border border-line bg-sheet">
      <summary className="flex cursor-pointer flex-wrap items-baseline justify-between gap-2 px-3 py-2">
        <span className="font-semibold">{email.subject}</span>
        <span className="text-[13px] text-ink-soft">{formatDateTime(email.at)}</span>
      </summary>
      <div className="border-t border-line px-3 py-3 text-sm">
        <p className="mb-2 text-[13px] text-ink-soft">From: onboarding@demo-payments.example. To: {to}. (Generated for the demo. Never sent.)</p>
        <p className="whitespace-pre-wrap">{email.body}</p>
      </div>
    </details>
  );
}

// ---------- /merchant/submitted/:id ----------

export function Submitted() {
  const { id } = useParams();
  const c = useCase(id);
  if (!c) return <Navigate to="/merchant" replace />;
  const acknowledgement = c.emails.find((e) => e.kind === 'submitted');
  return (
    <div className="mx-auto max-w-2xl py-6">
      <div className="text-center">
        <Stamp tone="text-stamp" large land>Submitted</Stamp>
        <h1 className="mt-5 text-3xl font-extrabold">Application submitted</h1>
        <p className="mt-2 text-ink-soft">
          Your application <span className="id-text">{c.id}</span> is with the onboarding team. This email was generated for you:
        </p>
      </div>
      <div className="mt-6">{acknowledgement && <EmailLetter email={acknowledgement} to={c.app.email} open />}</div>
      <div className="mt-8 rounded-lg border-2 border-ink bg-ink p-6 text-center text-white">
        <p className="text-white/80">In real life the merchant now waits. In this demo, you play the reviewer too.</p>
        <Link to={`/agent/case/${c.id}`} className="mt-4 inline-block rounded-md bg-white px-7 py-3.5 text-lg font-extrabold text-ink hover:bg-stamp-soft">
          Now check the agent side →
        </Link>
      </div>
      <p className="mt-4 text-center">
        <Link to={`/merchant/case/${c.id}`} className="text-sm font-semibold text-stamp underline">Or stay and open the merchant dashboard</Link>
      </p>
    </div>
  );
}

// ---------- /merchant/case/:id : the merchant dashboard ----------

const STATUS_SENTENCE: Record<Case['status'], string> = {
  draft: 'You have not submitted this application yet.',
  submitted: 'We have your application. The onboarding team is reviewing it.',
  action_required: 'The reviewer needs you to fix a few things before they can continue.',
  resubmitted: 'Thanks. Your fixes are with the reviewer.',
  activated: 'Your account is approved and your products are active.',
  rejected: 'We could not approve this application.',
};

function Tracker({ c }: { c: Case }) {
  const stage = c.status === 'activated' || c.status === 'rejected' ? 3 : 2;
  const labels = ['Submitted', c.status === 'action_required' ? 'Waiting for you' : 'Under review', c.status === 'rejected' ? 'Not approved' : 'Approved'];
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
      {labels.map((label, i) => {
        const n = i + 1;
        const done = n < stage || (n === 3 && stage === 3);
        const current = n === stage && stage !== 3;
        const tone = done ? (c.status === 'rejected' && n === 3 ? 'border-no bg-no text-white' : 'border-ok bg-ok text-white')
          : current ? (c.status === 'action_required' ? 'border-wait text-wait' : 'border-stamp text-stamp')
          : 'border-line text-ink-soft/60';
        return (
          <li key={label} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden className={`h-0.5 w-3 sm:w-12 ${n <= stage ? 'bg-ok' : 'bg-line'}`} />}
            <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-bold ${tone}`}>{done ? '✓' : n}</span>
            <span className={current || done ? 'font-semibold' : 'text-ink-soft'}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

// The form the merchant uses to answer a custom request from the agent.
function ReplyForm({ c, request }: { c: Case; request: CustomRequest }) {
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [docs, setDocs] = useState<DocRef[]>([]);
  const empty = !text.trim() && !link.trim() && docs.length === 0;
  return (
    <div className="mt-3 space-y-3 rounded-md border border-line bg-paper p-3">
      <Field label="Your reply">
        <TextArea rows={2} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <Field label="Link (optional)">
        <TextInput value={link} placeholder="https://" onChange={(e) => setLink(e.target.value)} />
      </Field>
      <div>
        <p className="mb-1 text-sm font-semibold">File (optional)</p>
        <DocSlotInput caseId={c.id} slot="other" docs={docs} onChange={setDocs} />
      </div>
      <Button
        variant="primary"
        disabled={empty}
        onClick={() => updateCase(c.id, (old) => replyCustomRequest(old, request.id, { text: text.trim(), link: link.trim(), doc: docs[0] }, now()))}
      >
        Send reply
      </Button>
    </div>
  );
}

function ActionNeeded({ c }: { c: Case }) {
  const defs = listItems(c);
  const rejected = defs.filter((def) => c.items[def.key]?.status === 'rejected');
  const blockers = resubmitBlockers(c);
  const navigate = useNavigate();
  return (
    <Panel title="Needs your action" className="border-wait/50">
      <ul className="space-y-4">
        {rejected.map((def) => {
          const state = c.items[def.key];
          const request = c.customRequests.find((r) => `custom_${r.id}` === def.key);
          return (
            <li key={def.key} className="rounded-md border border-line p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-bold">{def.label}</p>
                  <p className="text-sm"><span className="font-semibold text-no">{rejectReasonLabel(state.reasonCode)}.</span> {state.note && <>Reviewer’s note: “{state.note}”</>}</p>
                </div>
                {state.fixed ? (
                  <Stamp tone="text-ok">Fixed</Stamp>
                ) : def.step > 0 ? (
                  <Link to={`/merchant/apply/${c.id}?fix=${def.step}`}><Button variant="primary">Fix this</Button></Link>
                ) : null}
              </div>
              {state.fixed && <p className="mt-1 text-[13px] text-ink-soft">Goes back to the reviewer when you press Resubmit.</p>}
              {request && <ReplyForm c={c} request={request} />}
            </li>
          );
        })}
        {c.customRequests.filter((r) => !r.reply).map((request) => (
          <li key={request.id} className="rounded-md border border-line p-3">
            <p className="font-bold">Request from the reviewer</p>
            <p className="text-sm">“{request.message}”</p>
            <ReplyForm c={c} request={request} />
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <Button
          variant="primary"
          size="lg"
          disabled={blockers.length > 0}
          onClick={() => {
            updateCase(c.id, (old) => resubmit(old, now()));
            navigate(`/merchant/case/${c.id}`);
          }}
        >
          Resubmit
        </Button>
        <p className="text-sm text-ink-soft">
          {blockers.length > 0 ? `Still to do: ${blockers.length} item(s) above.` : 'Everything is fixed. Send it back to the reviewer.'}
        </p>
      </div>
    </Panel>
  );
}

// Everything the agent has said to the merchant, oldest first.
function Messages({ c }: { c: Case }) {
  const defs = listItems(c);
  const messages: { at: string; title: string; text: string; reply?: string }[] = [];
  for (const request of c.customRequests) {
    messages.push({
      at: request.raisedAt,
      title: 'Request',
      text: request.message,
      reply: request.reply ? [request.reply.text, request.reply.link].filter(Boolean).join(' ') || 'File attached' : undefined,
    });
  }
  for (const def of defs) {
    for (const entry of c.items[def.key]?.history ?? []) {
      if (entry.status === 'rejected' && entry.actor === 'agent') {
        messages.push({ at: entry.at, title: `${def.label}: not accepted`, text: entry.note || rejectReasonLabel(c.items[def.key].reasonCode) });
      }
    }
  }
  if (c.rejection) {
    messages.push({ at: c.decidedAt ?? '', title: 'Application not approved', text: `${rejectReasonLabel(c.rejection.reasonCode)}. ${c.rejection.note}` });
  }
  messages.sort((a, b) => a.at.localeCompare(b.at));
  if (messages.length === 0) return <p className="text-sm text-ink-soft">No messages yet. If the reviewer needs anything, it will show here.</p>;
  return (
    <ul className="space-y-3">
      {messages.map((m, i) => (
        <li key={i} className="text-sm">
          <p className="text-[13px] text-ink-soft">{formatDateTime(m.at)}</p>
          <p><strong>{m.title}.</strong> {m.text}</p>
          {m.reply && <p className="mt-0.5 border-l-2 border-stamp pl-2 text-ink-soft">You replied: {m.reply}</p>}
        </li>
      ))}
    </ul>
  );
}

export function MerchantDashboard() {
  const { id } = useParams();
  const c = useCase(id);
  if (!c) return <Navigate to="/merchant" replace />;
  if (c.status === 'draft') return <Navigate to={`/merchant/apply/${c.id}`} replace />;
  const emails = [...c.emails].reverse();
  const otherDocs = c.customRequests.map((r) => r.reply?.doc).filter((d): d is DocRef => !!d);

  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle
        title={displayName(c)}
        sub={<>Application <span className="id-text">{c.id}</span>, {ENTITY_LABEL[c.app.entityType]}, submitted {formatDate(c.submittedAt)}</>}
        right={<CaseStamp status={c.status} large />}
      />

      <div className="space-y-5">
        <Panel>
          <Tracker c={c} />
          <p className="mt-3">{STATUS_SENTENCE[c.status]}</p>
        </Panel>

        {c.status === 'activated' && (
          <section className="rounded-lg border-2 border-ok bg-ok-soft p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold">You are approved</h2>
                <p className="mt-1 text-ink-soft">Activated on {formatDate(c.decidedAt)}. These products are live on your account:</p>
              </div>
              <Stamp tone="text-ok" large land>Approved</Stamp>
            </div>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {c.activatedProducts.map((productId) => (
                <li key={productId} className="flex items-center gap-2 rounded-md border border-ok/40 bg-sheet px-3 py-2 font-semibold">
                  <span aria-hidden className="text-ok">✓</span>
                  {PRODUCTS.find((p) => p.id === productId)?.name ?? productId}
                </li>
              ))}
            </ul>
          </section>
        )}

        {c.status === 'rejected' && c.rejection && (
          <section className="rounded-lg border-2 border-no bg-no-soft p-5">
            <h2 className="text-xl font-extrabold">Application not approved</h2>
            <p className="mt-1"><strong>{rejectReasonLabel(c.rejection.reasonCode)}.</strong> {c.rejection.note}</p>
          </section>
        )}

        {c.status === 'action_required' && <ActionNeeded c={c} />}

        <div className="grid gap-5 lg:grid-cols-2">
          <Panel title="Messages from the reviewer">
            <Messages c={c} />
            {otherDocs.length > 0 && (
              <div className="mt-3 flex gap-3">{otherDocs.map((doc) => <DocThumb key={doc.id} doc={doc} size="sm" />)}</div>
            )}
          </Panel>
          <Panel title={`Inbox (${emails.length})`}>
            <div className="space-y-2">
              {emails.map((email, i) => <EmailLetter key={email.id} email={email} to={c.app.email} open={i === 0} />)}
            </div>
          </Panel>
        </div>

        <p className="text-sm text-ink-soft">
          Status: {CASE_STATUS_LABEL[c.status]}.{' '}
          <Link to={`/agent/case/${c.id}`} className="font-semibold text-stamp underline">See this case on the agent desk</Link>
        </p>
      </div>
    </div>
  );
}
