// The agent's queue: every case in a table, with search and filters.

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { CaseStatus, EntityType, RiskBand } from '../../types.ts';
import { CASE_STATUS_LABEL, ENTITY_LABEL } from '../../logic/items.ts';
import { assessAll } from '../../logic/risk.ts';
import { useStore } from '../../storage/store.ts';
import { BandStamp, CaseStamp, formatDate, PageTitle, Select, TextInput } from '../../ui/kit.tsx';

export function Queue() {
  const { cases, rulesYaml } = useStore();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<CaseStatus | 'all' | 'open'>('all');
  const [entity, setEntity] = useState<EntityType | 'all'>('all');
  const [band, setBand] = useState<RiskBand | 'all'>('all');

  const risk = assessAll(cases, rulesYaml);
  const text = search.trim().toLowerCase();
  const rows = cases
    .filter((c) => {
      if (status === 'open' && !['submitted', 'resubmitted'].includes(c.status)) return false;
      if (status !== 'all' && status !== 'open' && c.status !== status) return false;
      if (entity !== 'all' && c.app.entityType !== entity) return false;
      if (band !== 'all' && (c.status === 'draft' || risk.get(c.id)?.result.band !== band)) return false;
      if (text && !`${c.id} ${c.app.legalName} ${c.app.brandName}`.toLowerCase().includes(text)) return false;
      return true;
    })
    .sort((a, b) => (b.submittedAt ?? b.createdAt).localeCompare(a.submittedAt ?? a.createdAt));

  const waiting = cases.filter((c) => c.status === 'submitted' || c.status === 'resubmitted').length;

  return (
    <div>
      <PageTitle title="Agent desk" sub={`${waiting} case(s) waiting for review, ${cases.length} in total.`} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <TextInput type="search" placeholder="Search by name or case number" aria-label="Search cases" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="all">All statuses</option>
          <option value="open">Waiting for review</option>
          {(Object.keys(CASE_STATUS_LABEL) as CaseStatus[]).map((s) => <option key={s} value={s}>{CASE_STATUS_LABEL[s]}</option>)}
        </Select>
        <Select aria-label="Filter by entity type" value={entity} onChange={(e) => setEntity(e.target.value as typeof entity)}>
          <option value="all">All entity types</option>
          {(Object.keys(ENTITY_LABEL) as EntityType[]).map((t) => <option key={t} value={t}>{ENTITY_LABEL[t]}</option>)}
        </Select>
        <Select aria-label="Filter by risk band" value={band} onChange={(e) => setBand(e.target.value as typeof band)}>
          <option value="all">All risk bands</option>
          <option value="low">Low risk</option>
          <option value="medium">Medium risk</option>
          <option value="high">High risk</option>
        </Select>
      </div>

      {/* Phones: one card per case. Wider screens: the table below. */}
      <ul className="space-y-2 sm:hidden">
        {rows.map((c) => {
          const assessed = risk.get(c.id);
          return (
            <li key={c.id}>
              <Link to={`/agent/case/${c.id}`} className="block rounded-lg border border-line bg-sheet p-3 hover:border-stamp">
                <span className="flex items-start justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block font-semibold">{c.app.brandName || c.app.legalName || 'Not named yet'}</span>
                    <span className="block text-[13px] text-ink-soft">
                      <span className="id-text">{c.id}</span>, {ENTITY_LABEL[c.app.entityType]}
                    </span>
                  </span>
                  <CaseStamp status={c.status} />
                </span>
                <span className="mt-2 flex items-center justify-between gap-2 text-[13px] text-ink-soft">
                  {c.status === 'draft' || !assessed ? <span>Not scored</span> : (
                    <span className="flex items-center gap-2"><BandStamp band={assessed.result.band} />{assessed.result.score}</span>
                  )}
                  <span>{c.submittedAt ? formatDate(c.submittedAt) : 'Not submitted'}</span>
                </span>
              </Link>
            </li>
          );
        })}
        {rows.length === 0 && <li className="rounded-lg border border-line bg-sheet p-6 text-center text-ink-soft">No cases match. Clear the search or filters.</li>}
      </ul>

      <div className="hidden overflow-x-auto rounded-lg border border-line bg-sheet sm:block">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-ink-soft">
              <th className="px-4 py-2.5 font-medium">Case</th>
              <th className="px-4 py-2.5 font-medium">Merchant</th>
              <th className="px-4 py-2.5 font-medium">Entity type</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium">Risk band</th>
              <th className="px-4 py-2.5 font-medium">Submitted</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => {
              const assessed = risk.get(c.id);
              return (
                <tr key={c.id} className="cursor-pointer border-b border-line last:border-0 hover:bg-paper" onClick={() => navigate(`/agent/case/${c.id}`)}>
                  <td className="px-4 py-3">
                    <Link to={`/agent/case/${c.id}`} className="id-text text-stamp underline" onClick={(e) => e.stopPropagation()}>{c.id}</Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="block font-semibold">{c.app.brandName || c.app.legalName || 'Not named yet'}</span>
                    {c.app.brandName && c.app.brandName !== c.app.legalName && <span className="block text-[13px] text-ink-soft">{c.app.legalName}</span>}
                  </td>
                  <td className="px-4 py-3">{ENTITY_LABEL[c.app.entityType]}</td>
                  <td className="px-4 py-3"><CaseStamp status={c.status} /></td>
                  <td className="px-4 py-3">
                    {c.status === 'draft' || !assessed ? <span className="text-ink-soft">Not scored</span> : (
                      <span className="flex items-center gap-2"><BandStamp band={assessed.result.band} /><span className="text-ink-soft">{assessed.result.score}</span></span>
                    )}
                  </td>
                  <td className="px-4 py-3">{c.submittedAt ? formatDate(c.submittedAt) : <span className="text-ink-soft">Not yet</span>}</td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-ink-soft">No cases match. Clear the search or filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
