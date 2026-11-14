import type { Case } from '../../types.ts';
import type { Assessment } from '../../logic/risk.ts';
import { Panel } from '../../ui/kit.tsx';

export function ActivationTab(_props: { c: Case; assessment: Assessment; goTo: (tab: string) => void }) {
  return (
    <Panel title="Activation">
      <p className="text-sm text-ink-soft">The activation checklist arrives in phase 6.</p>
    </Panel>
  );
}
