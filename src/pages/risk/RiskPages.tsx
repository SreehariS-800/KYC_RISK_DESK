// The two risk screens: the portfolio dashboard and the rules page.

import { useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { DEFAULT_RULES_YAML } from '../../config/index.ts';
import type { CaseStatus, MccTier, RiskBand } from '../../types.ts';
import { CASE_STATUS_LABEL } from '../../logic/items.ts';
import { buildPortfolio } from '../../logic/portfolio.ts';
import { assessAll, assessCase } from '../../logic/risk.ts';
import { parseRulesYaml, setRuleEnabled } from '../../logic/rulesEngine.ts';
import { setRulesYaml, useStore } from '../../storage/store.ts';
import { BandStamp, Button, PageTitle, Panel, Stamp } from '../../ui/kit.tsx';

function RiskNav() {
  const tab = ({ isActive }: { isActive: boolean }) =>
    `-mb-px border-b-[3px] px-3 py-2 text-sm font-semibold ${isActive ? 'border-stamp text-stamp' : 'border-transparent text-ink-soft hover:text-ink'}`;
  return (
    <nav aria-label="Risk sections" className="mb-5 flex gap-1 border-b border-line">
      <NavLink to="/risk" end className={tab}>Portfolio</NavLink>
      <NavLink to="/risk/rules" className={tab}>Rules</NavLink>
    </nav>
  );
}

// A list of labelled bars. Each bar's length is its share of the largest count.
function Bars({ rows }: { rows: { label: string; count: number; tone: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.label} className="grid grid-cols-[130px_1fr_28px] items-center gap-3 text-sm">
          <span>{row.label}</span>
          <span className="h-4 rounded-sm bg-paper">
            <span className={`block h-4 rounded-sm ${row.tone}`} style={{ width: `${(row.count / max) * 100}%` }} />
          </span>
          <span className="text-right font-bold tabular-nums">{row.count}</span>
        </li>
      ))}
    </ul>
  );
}

const STATUS_TONE: Record<CaseStatus, string> = {
  draft: 'bg-line', submitted: 'bg-stamp', action_required: 'bg-wait', resubmitted: 'bg-stamp', activated: 'bg-ok', rejected: 'bg-no',
};
const BAND_TONE: Record<RiskBand, string> = { low: 'bg-ok', medium: 'bg-wait', high: 'bg-no' };
const TIER_TONE: Record<MccTier, string> = { low: 'bg-ok', medium: 'bg-wait', high: 'bg-no', restricted: 'bg-ink' };

// ---------- /risk ----------

export function PortfolioDashboard() {
  const { cases, rulesYaml } = useStore();
  const portfolio = buildPortfolio(cases, assessAll(cases, rulesYaml));
  const hours = portfolio.averageHoursToDecision;
  const scored = cases.filter((c) => c.status !== 'draft').length;

  return (
    <div>
      <PageTitle title="Risk dashboard" sub={`${cases.length} cases, ${scored} scored. Drafts are not scored.`} />
      <RiskNav />
      <div className="grid gap-5 lg:grid-cols-3">
        <Panel title="Cases by status">
          <Bars rows={(Object.keys(CASE_STATUS_LABEL) as CaseStatus[]).map((s) => ({ label: CASE_STATUS_LABEL[s], count: portfolio.byStatus[s], tone: STATUS_TONE[s] }))} />
        </Panel>
        <Panel title="Cases by risk band">
          <Bars rows={(['low', 'medium', 'high'] as RiskBand[]).map((b) => ({ label: `${b[0].toUpperCase()}${b.slice(1)} risk`, count: portfolio.byBand[b], tone: BAND_TONE[b] }))} />
        </Panel>
        <Panel title="Cases by MCC risk tier">
          <Bars rows={(['low', 'medium', 'high', 'restricted'] as MccTier[]).map((t) => ({ label: `${t[0].toUpperCase()}${t.slice(1)}`, count: portfolio.byTier[t], tone: TIER_TONE[t] }))} />
          <p className="mt-3 text-[13px] text-ink-soft">Tiers in the MCC list are placeholders. Until the agent sets an MCC, the merchant’s own category is used.</p>
        </Panel>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Panel title="Most-fired rules">
          {portfolio.ruleCounts.length === 0 ? (
            <p className="text-sm text-ink-soft">No rule has fired on any case.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-ink-soft">
                  <th className="py-1 pr-3 font-medium">Rule</th>
                  <th className="py-1 pr-3 text-right font-medium">Points</th>
                  <th className="py-1 text-right font-medium">Cases</th>
                </tr>
              </thead>
              <tbody>
                {portfolio.ruleCounts.map(({ rule, count }) => (
                  <tr key={rule.id} className="border-t border-line">
                    <td className="py-1.5 pr-3"><span className="id-text mr-1.5 text-ink-soft">{rule.id}</span>{rule.name}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{rule.points}</td>
                    <td className="py-1.5 text-right font-bold tabular-nums">{count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
        <Panel title="Time from submission to decision">
          {hours === undefined ? (
            <p className="text-sm text-ink-soft">No case has been activated or rejected yet.</p>
          ) : (
            <>
              <p className="text-5xl font-extrabold tabular-nums leading-none">
                {hours >= 48 ? (hours / 24).toFixed(1) : hours.toFixed(1)}
                <span className="ml-2 text-xl font-bold text-ink-soft">{hours >= 48 ? 'days' : 'hours'}</span>
              </p>
              <p className="mt-2 text-sm text-ink-soft">Average across {portfolio.decidedCount} decided case(s): activated or rejected.</p>
            </>
          )}
        </Panel>
      </div>

      <div className="mt-5">
        <Panel title={`Linked-merchant groups (${portfolio.groups.length})`}>
          {portfolio.groups.length === 0 ? (
            <p className="text-sm text-ink-soft">No merchants share a bank account, phone, email, address or website text.</p>
          ) : (
            <ul className="divide-y divide-line">
              {portfolio.groups.map((group, i) => (
                <li key={i} className="py-2.5 text-sm first:pt-0 last:pb-0">
                  <p className="flex flex-wrap gap-x-4 gap-y-1">
                    {group.members.map((m) => (
                      <Link key={m.caseId} to={`/agent/case/${m.caseId}?tab=risk`} className="font-bold text-stamp underline">
                        {m.name} <span className="id-text font-normal text-ink-soft">{m.caseId}</span>
                      </Link>
                    ))}
                  </p>
                  <p className="mt-0.5 text-ink-soft">Linked by: {group.reasons.join(', ').toLowerCase()}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

// ---------- /risk/rules ----------

export function RulesPage() {
  const { cases, rulesYaml } = useStore();
  const [draft, setDraft] = useState(rulesYaml);
  const picker = useRef<HTMLInputElement>(null);

  const saved = parseRulesYaml(rulesYaml);
  const parsed = parseRulesYaml(draft);
  const changed = draft !== rulesYaml;
  // Scores are worked out from what is in the editor (when it is valid),
  // so you can see the effect of an edit before saving it.
  const preview = parsed.config ?? saved.config;
  const live = assessAll(cases, rulesYaml);
  const scored = cases.filter((c) => c.status !== 'draft');
  const today = new Date();
  const previewRows = scored.map((c) => ({
    c,
    before: live.get(c.id)?.result,
    after: preview ? assessCase(c, cases, preview, today).result : undefined,
  }));
  const firedCount = (ruleId: string) => previewRows.filter((row) => row.after?.fired.some((r) => r.id === ruleId)).length;

  function apply(text: string) {
    setDraft(text);
    setRulesYaml(text);
  }
  function exportRules() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([rulesYaml], { type: 'text/yaml' }));
    link.download = 'rules.yaml';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <div>
      <PageTitle title="Rules" sub="Rules are plain data. Edit them here and every case is re-scored at once." />
      <RiskNav />
      <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <div className="space-y-5">
          <Panel title={`Rules (${preview?.rules.length ?? 0})`}>
            <ul className="divide-y divide-line">
              {(preview?.rules ?? []).map((rule) => (
                <li key={rule.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={rule.enabled}
                    aria-label={`${rule.name}: ${rule.enabled ? 'on' : 'off'}`}
                    disabled={!parsed.config}
                    onClick={() => apply(setRuleEnabled(draft, rule.id, !rule.enabled))}
                    className={`mt-0.5 flex h-6 w-11 shrink-0 items-center rounded-full border-2 px-0.5 transition-colors ${rule.enabled ? 'border-stamp bg-stamp' : 'border-line bg-paper'}`}
                  >
                    <span className={`h-4 w-4 rounded-full transition-transform ${rule.enabled ? 'translate-x-5 bg-white' : 'bg-ink-soft/50'}`} />
                  </button>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className={`font-bold ${rule.enabled ? '' : 'text-ink-soft'}`}>
                      <span className="id-text mr-1.5 text-ink-soft">{rule.id}</span>{rule.name}
                    </p>
                    <p className="text-ink-soft">
                      {rule.points} points{rule.hard_stop ? ', hard stop' : ''}, category {rule.category}. Fires on {firedCount(rule.id)} case(s).
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[13px] text-ink-soft">A switch saves straight away. Text edits are saved with the button under the editor.</p>
          </Panel>

          <Panel title="Scores with the rules in the editor">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-ink-soft">
                  <th className="py-1 pr-3 font-medium">Case</th>
                  <th className="py-1 pr-3 text-right font-medium">Score</th>
                  <th className="py-1 pr-3 font-medium">Band</th>
                  <th className="py-1 font-medium">Fired</th>
                </tr>
              </thead>
              <tbody>
                {previewRows.map(({ c, before, after }) => (
                  <tr key={c.id} className="border-t border-line">
                    <td className="py-1.5 pr-3">
                      <Link to={`/agent/case/${c.id}?tab=risk`} className="font-semibold text-stamp underline">{c.app.brandName || c.app.legalName}</Link>
                    </td>
                    <td className="py-1.5 pr-3 text-right font-bold tabular-nums">
                      {after?.score}
                      {before && after && before.score !== after.score && <span className="ml-1.5 font-normal text-ink-soft">was {before.score}</span>}
                    </td>
                    <td className="py-1.5 pr-3">{after && <BandStamp band={after.band} />}</td>
                    <td className="py-1.5 text-ink-soft">{after?.fired.map((r) => r.id).join(', ') || 'None'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </div>

        <Panel
          title="rules.yaml"
          action={parsed.errors.length === 0 ? <Stamp tone="text-ok">Valid</Stamp> : <Stamp tone="text-no">{parsed.errors.length} problem(s)</Stamp>}
        >
          <textarea
            value={draft}
            spellCheck={false}
            aria-label="Rules in YAML"
            onChange={(e) => setDraft(e.target.value)}
            className="h-[560px] w-full resize-y rounded-md border border-line bg-paper p-3 font-mono text-[13px] leading-relaxed focus:border-stamp focus:outline-none"
          />
          {parsed.errors.length > 0 && (
            <ul role="alert" className="mt-2 list-disc rounded-md border border-no/40 bg-no-soft py-2 pl-7 pr-3 text-sm">
              {parsed.errors.map((error) => <li key={error}>{error}</li>)}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="primary" disabled={!changed || parsed.errors.length > 0} onClick={() => setRulesYaml(draft)}>
              {changed ? 'Save rules' : 'Saved'}
            </Button>
            {changed && <Button onClick={() => setDraft(rulesYaml)}>Discard edits</Button>}
            <Button onClick={() => picker.current?.click()}>Import</Button>
            <Button onClick={exportRules}>Export</Button>
            <Button
              variant="danger"
              onClick={() => { if (window.confirm('Replace the rules with the ones shipped with the demo?')) apply(DEFAULT_RULES_YAML); }}
            >
              Reset to default
            </Button>
            <input
              ref={picker}
              type="file"
              accept=".yaml,.yml,text/yaml,text/plain"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) setDraft(await file.text());
                e.target.value = '';
              }}
            />
          </div>
          <p className="mt-2 text-[13px] text-ink-soft">Import loads a file into the editor; press Save rules to use it. Export downloads the saved rules.</p>
        </Panel>
      </div>
    </div>
  );
}
