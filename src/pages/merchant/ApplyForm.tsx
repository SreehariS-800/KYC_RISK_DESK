// The merchant application form: six steps, a "Fill with sample data" bar on each,
// and a "fix" mode used when the agent has rejected something.

import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { FRESH_PERSONAS, PRODUCTS, findMcc, rejectReasonLabel } from '../../config/index.ts';
import type { Application } from '../../types.ts';
import { fillStep } from '../../logic/application.ts';
import { markItemsFixed, saveApplication, submitApplication } from '../../logic/caseActions.ts';
import { STEP_TITLES, stepProblems } from '../../logic/formRules.ts';
import { ENTITY_LABEL, PAGE_LABEL, listItems } from '../../logic/items.ts';
import { now, updateCase, useCase } from '../../storage/store.ts';
import { Button, Facts, formatRupees, PageTitle, Panel, Select } from '../../ui/kit.tsx';
import { DocThumb } from '../../ui/docs.tsx';
import { captureIntoApplication, Step1, Step2, Step3, Step4, Step5, type StepProps } from './steps.tsx';

// The "Fill with sample data" bar shown on every step.
function SampleFill({ app, step, update }: { app: Application; step: number; update: StepProps['update'] }) {
  // On step 1 any sample merchant can be picked. Later steps offer the ones of the same business type.
  const options = step === 1 ? FRESH_PERSONAS : FRESH_PERSONAS.filter((p) => p.entityType === app.entityType);
  const remembered = options.find((p) => p.email === app.email)?.id ?? options[0]?.id ?? '';
  const [picked, setPicked] = useState('');
  const personaId = options.some((p) => p.id === picked) ? picked : remembered;

  async function fill() {
    const persona = options.find((p) => p.id === personaId);
    if (!persona) return;
    update((a) => fillStep(a, persona, step, now()));
    if (step === 3 && persona.websiteUrl) await captureIntoApplication(persona.websiteUrl, update);
  }

  if (step === 6 || options.length === 0) return null;
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-stamp/50 bg-stamp-soft/60 px-3 py-2.5">
      <span className="text-sm font-semibold text-stamp">No typing needed:</span>
      <Select value={personaId} onChange={(e) => setPicked(e.target.value)} className="!w-auto min-w-0 flex-1 !py-1.5 text-sm" aria-label="Sample merchant">
        {options.map((p) => (
          <option key={p.id} value={p.id}>{p.label}</option>
        ))}
      </Select>
      <Button variant="primary" onClick={fill}>Fill with sample data</Button>
    </div>
  );
}

// Step 6: everything the merchant entered, on one page.
function Review({ app }: { app: Application }) {
  const docs = Object.values(app.docs).flat();
  const registry = app.cin.result ?? app.llpin.result;
  return (
    <div className="space-y-4">
      <Panel title="Business">
        <Facts
          rows={[
            ['Business type', ENTITY_LABEL[app.entityType]],
            ['Legal name', app.legalName],
            ['Contact', `${app.email}, ${app.phone}`],
            ['Brand name', app.brandName],
            ['What you sell', app.description],
            ['Category', findMcc(app.category)?.description ?? ''],
            ['Monthly volume', formatRupees(app.monthlyVolume)],
            ['Average ticket', formatRupees(app.avgTicket)],
            ['Registered address', app.registeredAddress],
            ['Operating address', app.operatingAddress],
            ['Products wanted', app.products.map((id) => PRODUCTS.find((p) => p.id === id)?.name ?? id).join(', ')],
          ]}
        />
      </Panel>
      <Panel title="Identity and documents">
        <Facts
          rows={[
            ['PAN', app.pan.value && <span className="id-text">{app.pan.value}</span>],
            ...(app.aadhaar.last4 ? [['Aadhaar', <span className="id-text">XXXX XXXX {app.aadhaar.last4}</span>] as [string, React.ReactNode]] : []),
            ...(app.gstin.value ? [['GSTIN', <span className="id-text">{app.gstin.value}</span>] as [string, React.ReactNode]] : []),
            ...(app.udyam.value ? [['Udyam', <span className="id-text">{app.udyam.value}</span>] as [string, React.ReactNode]] : []),
            ...(app.cin.value ? [['CIN', <span className="id-text">{app.cin.value}</span>] as [string, React.ReactNode]] : []),
            ...(app.llpin.value ? [['LLPIN', <span className="id-text">{app.llpin.value}</span>] as [string, React.ReactNode]] : []),
            ...(registry?.found ? [['Registry status', registry.status === 'active' ? 'Active' : 'Struck off'] as [string, React.ReactNode]] : []),
            ...(app.signatory.name ? [['Signatory', `${app.signatory.name}, ${app.signatory.designation}`] as [string, React.ReactNode]] : []),
            ...(app.entityType === 'partnership' ? [['Partners', app.partners.map((p) => p.name).filter(Boolean).join(', ')] as [string, React.ReactNode]] : []),
          ]}
        />
        {docs.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-3">
            {docs.map((doc) => <DocThumb key={doc.id} doc={doc} size="sm" />)}
          </div>
        )}
      </Panel>
      <Panel title="Website and app">
        <Facts
          rows={[
            ['Website', app.websiteUrl],
            ['App', app.appLink],
            ...Object.entries(app.links).map(([kind, link]) => [PAGE_LABEL[kind as keyof typeof PAGE_LABEL], link] as [string, React.ReactNode]),
          ]}
        />
      </Panel>
      <Panel title="Bank account">
        <Facts
          rows={[
            ['Account holder', app.bank.holderName],
            ['Account number', app.bank.accountNumber && <span className="id-text">{app.bank.accountNumber}</span>],
            ['IFSC', app.bank.ifsc && <span className="id-text">{app.bank.ifsc}</span>],
            ['Penny drop', app.bank.result ? `${app.bank.result.message}${app.bank.result.verified ? `, name match ${app.bank.result.nameMatch}%` : ''}` : ''],
          ]}
        />
      </Panel>
    </div>
  );
}

export function ApplyForm() {
  const { id } = useParams();
  const c = useCase(id);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const fixStep = Number(params.get('fix')) || 0; // set when the merchant is fixing a rejected item
  const [step, setStep] = useState(fixStep || c?.formStep || 1);
  const [showProblems, setShowProblems] = useState(false);
  const justSubmitted = useRef(false);

  if (!c) return <Navigate to="/merchant" replace />;
  // A submitted application has no form any more: show the "submitted" screen right
  // after pressing Submit, and the dashboard on any later visit.
  if (!fixStep && c.status !== 'draft') {
    return <Navigate to={justSubmitted.current ? `/merchant/submitted/${c.id}` : `/merchant/case/${c.id}`} replace />;
  }
  const caseId = c.id;
  const app = c.app;

  // Every change is saved straight away, so a half-filled form survives a page reload.
  const update: StepProps['update'] = (change) => {
    updateCase(caseId, (old) => saveApplication(old, change(old.app), old.formStep));
  };

  function goTo(next: number) {
    setShowProblems(false);
    setStep(next);
    updateCase(caseId, (old) => {
      const nextApp = structuredClone(old.app);
      // The account holder name starts as the legal name.
      if (next === 5 && !nextApp.bank.holderName) nextApp.bank.holderName = nextApp.legalName;
      return saveApplication(old, nextApp, Math.max(old.formStep, next));
    });
    window.scrollTo({ top: 0 });
  }

  const problems = stepProblems(app, step);
  const stepProps: StepProps = { caseId, app, update };
  const stepBody =
    step === 1 ? <Step1 {...stepProps} /> :
    step === 2 ? <Step2 {...stepProps} /> :
    step === 3 ? <Step3 {...stepProps} /> :
    step === 4 ? <Step4 {...stepProps} /> :
    step === 5 ? <Step5 {...stepProps} /> :
    <Review app={app} />;

  const problemList = showProblems && problems.length > 0 && (
    <div role="alert" className="mt-5 rounded-lg border border-no/40 bg-no-soft p-3 text-sm">
      <p className="font-semibold text-no">Before you continue:</p>
      <ul className="mt-1 list-disc pl-5">
        {problems.map((p) => <li key={p}>{p}</li>)}
      </ul>
    </div>
  );

  // ----- Fix mode: one step, with the agent's reasons on top -----
  if (fixStep) {
    const rejectedHere = listItems(c).filter((def) => def.step === fixStep && c.items[def.key]?.status === 'rejected');
    return (
      <div className="mx-auto max-w-3xl">
        <PageTitle title={`Fix: ${STEP_TITLES[fixStep - 1]}`} sub={`Application ${c.id}`} />
        <div className="mb-5 rounded-lg border border-wait/40 bg-wait-soft p-4">
          <p className="font-semibold text-wait">The reviewer asked you to fix:</p>
          <ul className="mt-2 space-y-1.5 text-sm">
            {rejectedHere.map((def) => (
              <li key={def.key}>
                <strong>{def.label}.</strong> {rejectReasonLabel(c.items[def.key].reasonCode)}
                {c.items[def.key].note ? `. “${c.items[def.key].note}”` : ''}
              </li>
            ))}
          </ul>
        </div>
        <SampleFill app={app} step={fixStep} update={update} />
        {stepBody}
        {problemList}
        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            variant="primary"
            size="lg"
            onClick={() => {
              if (problems.length > 0) return setShowProblems(true);
              updateCase(caseId, (old) => markItemsFixed(old, rejectedHere.map((d) => d.key), now()));
              navigate(`/merchant/case/${caseId}`);
            }}
          >
            Save fix and go back
          </Button>
          <Link to={`/merchant/case/${caseId}`}><Button size="lg">Cancel</Button></Link>
        </div>
      </div>
    );
  }

  // ----- Normal mode: the six-step form -----
  const firstIncomplete = [1, 2, 3, 4, 5].find((s) => stepProblems(app, s).length > 0) ?? 6;
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[220px_1fr]">
      <nav aria-label="Form steps" className="min-w-0 lg:sticky lg:top-4 lg:self-start">
        <p className="mb-2 text-[13px] text-ink-soft">Application <span className="id-text">{c.id}</span></p>
        <ol className="flex gap-1 overflow-x-auto lg:block lg:space-y-1">
          {STEP_TITLES.map((title, i) => {
            const n = i + 1;
            const reachable = n <= firstIncomplete;
            const done = n < firstIncomplete && n !== step;
            return (
              <li key={title} className="shrink-0">
                <button
                  type="button"
                  disabled={!reachable}
                  aria-current={n === step ? 'step' : undefined}
                  onClick={() => goTo(n)}
                  className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm ${
                    n === step ? 'bg-stamp text-white font-semibold' : reachable ? 'hover:bg-sheet' : 'text-ink-soft/60'
                  }`}
                >
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${n === step ? 'border-white' : done ? 'border-ok bg-ok text-white' : 'border-current'}`}>
                    {done ? '✓' : n}
                  </span>
                  {title}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="min-w-0 max-w-3xl">
        <PageTitle title={STEP_TITLES[step - 1]} sub={`Step ${step} of 6`} />
        <SampleFill app={app} step={step} update={update} />
        {stepBody}
        {problemList}
        <div className="mt-6 flex flex-wrap gap-3">
          {step > 1 && <Button size="lg" onClick={() => goTo(step - 1)}>Back</Button>}
          {step < 6 ? (
            <Button variant="primary" size="lg" onClick={() => (problems.length > 0 ? setShowProblems(true) : goTo(step + 1))}>
              Continue
            </Button>
          ) : (
            <Button
              variant="primary"
              size="lg"
              onClick={() => {
                if (problems.length > 0) return setShowProblems(true);
                justSubmitted.current = true;
                updateCase(caseId, (old) => submitApplication(old, now()));
              }}
            >
              Submit application
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
