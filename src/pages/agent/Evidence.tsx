// What the agent sees beside each review item: the values the merchant entered,
// the result of the simulated check, and the document or website snapshot.

import type { ReactNode } from 'react';
import { MCC_LIST, findMcc } from '../../config/index.ts';
import type { AadhaarField, Case, DocRef, IdField, PageKind, PageSnapshot, PanResult, RegistryResult } from '../../types.ts';
import { setMcc } from '../../logic/caseActions.ts';
import { nameMatch } from '../../logic/nameMatch.ts';
import { checkGstinMatchesPan, checkPanFitsEntity, checkPanFormat } from '../../logic/validators.ts';
import { now, updateCase } from '../../storage/store.ts';
import { CheckLine, Facts, Field, formatDate, formatDateTime, formatRupees, Select, Stamp } from '../../ui/kit.tsx';
import { DocThumb } from '../../ui/docs.tsx';

const id = (value: string) => (value ? <span className="id-text">{value}</span> : '');

function MatchLine({ label, a, b }: { label: string; a: string; b: string }) {
  if (!a || !b) return null;
  const score = nameMatch(a, b);
  return <CheckLine ok={score >= 70}>{label}: {score}% match (“{a}” against “{b}”)</CheckLine>;
}

function Docs({ docs }: { docs: DocRef[] }) {
  if (docs.length === 0) return <p className="text-sm text-ink-soft">No document provided.</p>;
  return <div className="flex flex-wrap gap-3">{docs.map((doc) => <DocThumb key={doc.id} doc={doc} />)}</div>;
}

function PanEvidence({ c, pan, compareTo }: { c: Case; pan: IdField<PanResult>; compareTo?: string }) {
  if (!pan.value) return <p className="text-sm text-ink-soft">No PAN provided.</p>;
  const fits = checkPanFitsEntity(pan.value, c.app.entityType);
  return (
    <div className="space-y-1">
      <Facts rows={[['PAN entered', id(pan.value)], ['Name on PAN', pan.result?.name ?? '']]} />
      <CheckLine ok={checkPanFormat(pan.value).ok}>Format is valid</CheckLine>
      {compareTo !== undefined && <CheckLine ok={fits.ok}>{fits.ok ? '4th letter fits the entity type' : fits.message}</CheckLine>}
      <CheckLine ok={!!pan.result?.valid}>{pan.result?.message ?? 'Check not run'}</CheckLine>
      {compareTo && pan.result?.found && <MatchLine label="Name on PAN vs legal name" a={pan.result.name} b={compareTo} />}
    </div>
  );
}

function AadhaarEvidence({ field, compareTo }: { field: AadhaarField; compareTo?: string }) {
  if (!field.last4) return <p className="text-sm text-ink-soft">Aadhaar OTP not attempted.</p>;
  return (
    <div className="space-y-1">
      <Facts rows={[['Aadhaar', <span className="id-text">XXXX XXXX {field.last4}</span>], ['Name returned', field.result?.name ?? '']]} />
      <CheckLine ok={!!field.result?.verified}>{field.result?.message ?? 'Check not run'}</CheckLine>
      {compareTo && field.result?.verified && <MatchLine label="Aadhaar name vs expected name" a={field.result.name} b={compareTo} />}
      <p className="text-[13px] text-ink-soft">Only the last 4 digits are stored.</p>
    </div>
  );
}

function GstinEvidence({ c }: { c: Case }) {
  const g = c.app.gstin;
  if (!g.value) return <p className="text-sm text-ink-soft">No GSTIN provided.</p>;
  const panMatch = checkGstinMatchesPan(g.value, c.app.pan.value);
  return (
    <div className="space-y-1">
      <Facts
        rows={[
          ['GSTIN entered', id(g.value)],
          ['Legal name', g.result?.legalName ?? ''],
          ['Trade name', g.result?.tradeName ?? ''],
          ['Status', g.result?.status ?? ''],
          ['Registered on', formatDate(g.result?.registeredOn)],
          ['Address', g.result?.address ?? ''],
        ]}
      />
      <CheckLine ok={panMatch.ok}>{panMatch.ok ? 'Characters 3 to 12 match the PAN' : panMatch.message}</CheckLine>
      <CheckLine ok={!!g.result?.active}>{g.result?.message ?? 'Check not run'}</CheckLine>
    </div>
  );
}

function UdyamEvidence({ c }: { c: Case }) {
  const u = c.app.udyam;
  if (!u.value) return <p className="text-sm text-ink-soft">No Udyam number provided.</p>;
  return (
    <div className="space-y-1">
      <Facts rows={[['Udyam entered', id(u.value)], ['Enterprise name', u.result?.name ?? ''], ['Type', u.result?.enterpriseType ?? ''], ['Registered on', formatDate(u.result?.registeredOn)]]} />
      <CheckLine ok={!!u.result?.found}>{u.result?.message ?? 'Check not run'}</CheckLine>
    </div>
  );
}

export function RegistryFacts({ r, peopleLabel }: { r: RegistryResult; peopleLabel: string }) {
  return (
    <Facts
      rows={[
        ['Name', r.name],
        ['Status', r.status === 'active' ? 'Active' : r.status === 'struck_off' ? <span className="font-bold text-no">Struck off</span> : 'Not found'],
        ['Incorporated', formatDate(r.incorporatedOn)],
        ['Authorised capital', r.authorisedCapital ? formatRupees(r.authorisedCapital) : 'Not applicable'],
        ['Paid-up capital / contribution', formatRupees(r.paidUpCapital)],
        [peopleLabel, r.people.join(', ')],
        ['Registered address', r.address],
        ['Listed', r.listed ? 'Yes' : 'No'],
      ]}
    />
  );
}

function RegistryEvidence({ c, kind }: { c: Case; kind: 'cin' | 'llpin' }) {
  const field = c.app[kind];
  if (!field.value) return <p className="text-sm text-ink-soft">Not provided.</p>;
  return (
    <div className="space-y-1.5">
      <Facts rows={[[kind === 'cin' ? 'CIN entered' : 'LLPIN entered', id(field.value)]]} />
      <CheckLine ok={field.result?.status === 'active'}>{field.result?.message ?? 'Check not run'}</CheckLine>
      {field.result?.found && (
        <>
          <RegistryFacts r={field.result} peopleLabel={kind === 'cin' ? 'Directors' : 'Partners'} />
          <MatchLine label="Registry name vs legal name" a={field.result.name} b={c.app.legalName} />
        </>
      )}
      <p className="text-[13px] text-ink-soft">Simulated registry record.</p>
    </div>
  );
}

// A captured web page, drawn as a small browser window with a "Captured on" stamp.
export function Snapshot({ page }: { page: PageSnapshot }) {
  const src = new URL(page.openUrl, document.baseURI).href;
  return (
    <figure className="w-full max-w-[380px]">
      <div className="overflow-hidden rounded-md border border-line bg-sheet">
        <div className="flex items-center gap-1.5 border-b border-line bg-paper px-2 py-1">
          <span aria-hidden className="h-2 w-2 rounded-full bg-line" />
          <span aria-hidden className="h-2 w-2 rounded-full bg-line" />
          <span className="ml-1 truncate text-[11px] text-ink-soft">{page.url}</span>
        </div>
        <div className="relative h-[230px] overflow-hidden">
          <iframe
            src={src}
            title={`Snapshot of ${page.title}`}
            loading="lazy"
            sandbox=""
            tabIndex={-1}
            aria-hidden
            className="pointer-events-none absolute left-0 top-0 h-[575px] w-[950px] origin-top-left scale-[0.4] border-0"
          />
          <div className="absolute bottom-2 right-2 bg-sheet/90">
            <Stamp tone="text-stamp">Captured {formatDateTime(page.capturedAt)}</Stamp>
          </div>
        </div>
      </div>
      <figcaption className="mt-1.5 text-[13px] text-ink-soft">
        <span className="font-semibold text-ink">{page.title}.</span> {page.excerpt.slice(0, 150)}…{' '}
        <a href={src} target="_blank" rel="noreferrer" className="font-semibold text-stamp underline">Open page</a>
      </figcaption>
    </figure>
  );
}

function ExternalLink({ url }: { url: string }) {
  return (
    <a href={url} target="_blank" rel="noreferrer" className="break-all font-semibold text-stamp underline">{url}</a>
  );
}

function PageEvidence({ c, kind }: { c: Case; kind: PageKind }) {
  const link = c.app.links[kind];
  const pages = c.app.capture?.pages ?? [];
  const snapshot = pages.find((p) => p.url === link);
  if (!link) {
    const found = pages.find((p) => p.kind === kind);
    return (
      <div className="space-y-1">
        <p className="text-sm text-ink-soft">The merchant gave no link for this page.</p>
        {c.app.capture?.status === 'captured' && !found && <CheckLine ok={false}>No such page was found when the website was captured</CheckLine>}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <Facts rows={[['Link given', snapshot ? link : <ExternalLink url={link} />]]} />
      {snapshot ? <Snapshot page={snapshot} /> : <p className="text-sm text-ink-soft">Not captured: live crawling is off in the demo. Open the link to check it by hand.</p>}
    </div>
  );
}

function MccEvidence({ c, locked }: { c: Case; locked: boolean }) {
  const merchantPick = findMcc(c.app.category);
  const options = MCC_LIST.map((m) => (
    <option key={m.code} value={m.code}>{m.code} {m.description} ({m.risk_tier} risk)</option>
  ));
  return (
    <div className="space-y-3">
      <p className="text-sm">
        Merchant’s own pick: <strong>{merchantPick ? `${merchantPick.code} ${merchantPick.description}` : 'none'}</strong>
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="MCC">
          <Select
            value={c.mcc}
            disabled={locked}
            onChange={(e) =>
              // The NPCI MCC follows the MCC unless the agent has set it apart.
              updateCase(c.id, (old) => setMcc(old, e.target.value, old.npciMcc === '' || old.npciMcc === old.mcc ? e.target.value : old.npciMcc, now()))
            }
          >
            <option value="">Choose an MCC</option>
            {options}
          </Select>
        </Field>
        <Field label="NPCI MCC" hint="Used for UPI. Starts as the same code; change it if UPI needs a different one.">
          <Select value={c.npciMcc} disabled={locked} onChange={(e) => updateCase(c.id, (old) => setMcc(old, old.mcc, e.target.value, now()))}>
            <option value="">Choose an NPCI MCC</option>
            {options}
          </Select>
        </Field>
      </div>
      <p className="text-[13px] text-ink-soft">Risk tiers in the MCC list are placeholders.</p>
    </div>
  );
}

// Picks the right evidence block for an item key.
export function Evidence({ c, itemKey, locked }: { c: Case; itemKey: string; locked: boolean }): ReactNode {
  const app = c.app;
  const personal = app.entityType === 'individual' || app.entityType === 'proprietor';

  if (itemKey.startsWith('page_')) return <PageEvidence c={c} kind={itemKey.slice(5) as PageKind} />;
  if (itemKey.startsWith('custom_')) {
    const request = c.customRequests.find((r) => `custom_${r.id}` === itemKey);
    if (!request) return null;
    return (
      <div className="space-y-1.5 text-sm">
        <p>Asked on {formatDateTime(request.raisedAt)}: “{request.message}”</p>
        {request.reply ? (
          <div className="rounded-md border border-line bg-paper p-2.5">
            <p className="text-[13px] text-ink-soft">Merchant replied on {formatDateTime(request.reply.at)}</p>
            {request.reply.text && <p>{request.reply.text}</p>}
            {request.reply.link && <p><ExternalLink url={request.reply.link} /></p>}
            {request.reply.doc && <div className="mt-2"><DocThumb doc={request.reply.doc} /></div>}
          </div>
        ) : (
          <p className="text-ink-soft">Waiting for the merchant’s reply.</p>
        )}
      </div>
    );
  }

  switch (itemKey) {
    case 'legal_name':
      return (
        <div className="space-y-1">
          <Facts rows={[['Legal name entered', app.legalName], ['Name on PAN', app.pan.result?.name ?? '']]} />
          {app.pan.result?.found && <MatchLine label="Legal name vs PAN name" a={app.legalName} b={app.pan.result.name} />}
        </div>
      );
    case 'pan':
      return <PanEvidence c={c} pan={app.pan} compareTo={app.legalName} />;
    case 'aadhaar':
      return <AadhaarEvidence field={app.aadhaar} compareTo={personal ? app.legalName : undefined} />;
    case 'business_proof':
      return (
        <div className="space-y-3">
          {app.gstin.value && <GstinEvidence c={c} />}
          {app.udyam.value && <UdyamEvidence c={c} />}
          {app.docs.business_proof.length > 0 && <Docs docs={app.docs.business_proof} />}
          {!app.gstin.value && !app.udyam.value && app.docs.business_proof.length === 0 && <p className="text-sm text-ink-soft">No business proof provided.</p>}
        </div>
      );
    case 'gstin':
      return <GstinEvidence c={c} />;
    case 'udyam':
      return <UdyamEvidence c={c} />;
    case 'cin':
      return <RegistryEvidence c={c} kind="cin" />;
    case 'llpin':
      return <RegistryEvidence c={c} kind="llpin" />;
    case 'doc_llp_deed':
      return <Docs docs={app.docs.llp_deed} />;
    case 'doc_moa':
      return <Docs docs={app.docs.moa} />;
    case 'doc_aoa':
      return <Docs docs={app.docs.aoa} />;
    case 'doc_partnership_deed':
      return <Docs docs={app.docs.partnership_deed} />;
    case 'iec':
      return <Docs docs={app.docs.iec} />;
    case 'other_docs':
      return <Docs docs={app.docs.other} />;
    case 'signatory': {
      const s = app.signatory;
      const registry = app.cin.result ?? app.llpin.result;
      const inRegistry = !!registry?.people.some((person) => nameMatch(person, s.name) >= 80);
      return (
        <div className="space-y-2">
          <Facts rows={[['Name', s.name], ['Designation', s.designation]]} />
          {registry?.found && (
            <CheckLine ok={inRegistry}>
              {inRegistry ? 'Signatory appears in the registry record' : `Signatory is not among the registry names (${registry.people.join(', ')})`}
            </CheckLine>
          )}
          <PanEvidence c={c} pan={s.pan} />
          {s.pan.result?.found && <MatchLine label="Signatory name vs PAN name" a={s.name} b={s.pan.result.name} />}
          <AadhaarEvidence field={s.aadhaar} compareTo={s.name} />
        </div>
      );
    }
    case 'partners':
      return (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-ink-soft">
              <th className="py-1 pr-3 font-medium">Partner</th>
              <th className="py-1 pr-3 font-medium">PAN</th>
              <th className="py-1 pr-3 font-medium">Name on PAN</th>
              <th className="py-1 font-medium">Match</th>
            </tr>
          </thead>
          <tbody>
            {app.partners.filter((p) => p.name || p.pan.value).map((p, i) => (
              <tr key={i} className="border-t border-line">
                <td className="py-1.5 pr-3 font-medium">{p.name}</td>
                <td className="py-1.5 pr-3">{id(p.pan.value)}</td>
                <td className="py-1.5 pr-3">{p.pan.result?.found ? p.pan.result.name : p.pan.result?.message ?? 'Not checked'}</td>
                <td className="py-1.5">{p.pan.result?.found ? `${nameMatch(p.name, p.pan.result.name)}%` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    case 'website': {
      const capture = app.capture;
      if (!app.websiteUrl) return <p className="text-sm text-ink-soft">No website given.</p>;
      const home = capture?.pages.find((p) => p.kind === 'home');
      return (
        <div className="space-y-2">
          <Facts rows={[['Website', home ? app.websiteUrl : <ExternalLink url={app.websiteUrl} />], ['Brand name', app.brandName]]} />
          {capture && <CheckLine ok={capture.status === 'captured'}>{capture.note}</CheckLine>}
          {home && <Snapshot page={home} />}
        </div>
      );
    }
    case 'app':
      return app.appLink ? (
        <div className="space-y-1">
          <Facts rows={[['App link', <ExternalLink url={app.appLink} />]]} />
          <p className="text-sm text-ink-soft">App stores are not captured in the demo. Open the link to check it by hand.</p>
        </div>
      ) : (
        <p className="text-sm text-ink-soft">No app link given.</p>
      );
    case 'business_model':
      return (
        <Facts
          rows={[
            ['What they sell', app.description],
            ['Merchant’s category', findMcc(app.category)?.description ?? ''],
            ['Monthly volume', formatRupees(app.monthlyVolume)],
            ['Average ticket', formatRupees(app.avgTicket)],
            ['Brand name', app.brandName],
          ]}
        />
      );
    case 'address': {
      const registry = app.cin.result ?? app.llpin.result;
      return (
        <Facts
          rows={[
            ['Registered address', app.registeredAddress],
            ['Operating address', app.operatingAddress],
            ...(registry?.found ? [['Address in registry', registry.address] as [string, ReactNode]] : []),
            ...(app.gstin.result?.found ? [['Address on GSTIN', app.gstin.result.address] as [string, ReactNode]] : []),
          ]}
        />
      );
    }
    case 'mcc':
      return <MccEvidence c={c} locked={locked} />;
    case 'bank': {
      const bank = app.bank;
      if (!bank.accountNumber) return <p className="text-sm text-ink-soft">No bank account given.</p>;
      return (
        <div className="space-y-1">
          <Facts
            rows={[
              ['Account holder', bank.holderName],
              ['Account number', id(bank.accountNumber)],
              ['IFSC', id(bank.ifsc)],
              ['Bank', bank.result?.bankName ?? ''],
              ['Name at bank', bank.result?.nameAtBank ?? ''],
            ]}
          />
          <CheckLine ok={!!bank.result?.verified}>{bank.result?.message ?? 'Penny drop not run'}</CheckLine>
          {bank.result?.verified && (
            <CheckLine ok={bank.result.nameMatch >= 70}>Name at bank vs legal name: {nameMatch(bank.result.nameAtBank, app.legalName)}% match</CheckLine>
          )}
        </div>
      );
    }
    default:
      return null;
  }
}
