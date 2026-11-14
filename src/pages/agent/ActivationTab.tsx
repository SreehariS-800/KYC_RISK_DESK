// The Activation tab: the gate checklist, the product list and the Activate button.

import { useState } from 'react';
import { PRODUCTS } from '../../config/index.ts';
import type { Case } from '../../types.ts';
import { checkActivationGate, productChoices } from '../../logic/activationGate.ts';
import { activate } from '../../logic/caseActions.ts';
import type { Assessment } from '../../logic/risk.ts';
import { now, updateCase } from '../../storage/store.ts';
import { Button, formatDateTime, Panel, Stamp } from '../../ui/kit.tsx';

export function ActivationTab({ c, assessment, goTo }: { c: Case; assessment: Assessment; goTo: (tab: string) => void }) {
  const gate = checkActivationGate(c, assessment.result);
  const choices = productChoices(c, assessment.signals);
  // Products the merchant asked for start ticked. The agent's own ticks are kept here.
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const isTicked = (id: string, requested: boolean, eligible: boolean) => eligible && (ticks[id] ?? requested);
  const selected = choices.filter((ch) => isTicked(ch.product.id, ch.requested, ch.eligible)).map((ch) => ch.product.id);
  const withAgent = c.status === 'submitted' || c.status === 'resubmitted';

  if (c.status === 'activated') {
    return (
      <Panel title="Activation">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-lg font-bold">Activated on {formatDateTime(c.decidedAt)}</p>
            <p className="mt-1 text-sm text-ink-soft">Products switched on:</p>
          </div>
          <Stamp tone="text-ok" large>Activated</Stamp>
        </div>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {c.activatedProducts.map((id) => (
            <li key={id} className="rounded-md border border-ok/40 bg-ok-soft px-3 py-2 text-sm font-semibold">
              <span aria-hidden className="mr-1.5 text-ok">✓</span>{PRODUCTS.find((p) => p.id === id)?.name ?? id}
            </li>
          ))}
        </ul>
      </Panel>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      <Panel title="Activation checklist">
        <ol className="space-y-4">
          {gate.conditions.map((condition, i) => (
            <li key={condition.label} className="flex gap-3">
              <span
                aria-label={condition.ok ? 'Met' : 'Not met'}
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white ${condition.ok ? 'bg-ok' : 'bg-no'}`}
              >
                {condition.ok ? '✓' : '✕'}
              </span>
              <div className="min-w-0 text-sm">
                <p className="font-bold">{i + 1}. {condition.label}</p>
                {!condition.ok && (
                  <>
                    <ul className="mt-1 list-disc pl-5 text-ink-soft">
                      {condition.blocking.slice(0, 6).map((line) => <li key={line}>{line}</li>)}
                      {condition.blocking.length > 6 && <li>and {condition.blocking.length - 6} more</li>}
                    </ul>
                    <button type="button" className="mt-1 font-semibold text-stamp underline" onClick={() => goTo(condition.tab)}>Go and fix this</button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ol>
      </Panel>

      <Panel title="Products">
        <ul className="space-y-2">
          {choices.map(({ product, requested, eligible, reason }) => (
            <li key={product.id}>
              <label className={`flex items-start gap-2.5 rounded-md border px-3 py-2 ${eligible ? 'border-line' : 'border-line bg-paper text-ink-soft/80'}`}>
                <input
                  type="checkbox"
                  className="mt-1 accent-stamp"
                  disabled={!eligible || !withAgent}
                  checked={isTicked(product.id, requested, eligible)}
                  onChange={(e) => setTicks({ ...ticks, [product.id]: e.target.checked })}
                />
                <span className="text-sm">
                  <span className="font-bold">{product.name}</span>
                  {requested && <span className="ml-2 text-[13px] text-stamp">Asked for by the merchant</span>}
                  {!eligible && <span className="block text-[13px]">{reason}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
        <div className="mt-4 border-t border-line pt-4">
          <Button
            variant="primary"
            size="lg"
            disabled={!withAgent || !gate.canActivate || selected.length === 0}
            onClick={() => updateCase(c.id, (old) => activate(old, selected, now()))}
          >
            Activate {selected.length} product(s)
          </Button>
          <p className="mt-2 text-[13px] text-ink-soft">
            {!withAgent
              ? 'This case is not with the agent right now, so it cannot be activated.'
              : !gate.canActivate
                ? 'Blocked until every line of the checklist has a tick.'
                : selected.length === 0
                  ? 'Tick at least one product.'
                  : 'All conditions are met. Activating emails the merchant and switches their dashboard to the approved screen.'}
          </p>
        </div>
        <p className="mt-3 text-[13px] text-ink-soft">Eligibility rules live in src/config/products.yaml and are placeholders.</p>
      </Panel>
    </div>
  );
}
