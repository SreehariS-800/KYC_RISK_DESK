// The five data-entry steps of the merchant form.
// These components only draw fields. The checks themselves live in src/logic/.

import { useState } from 'react';
import { MCC_LIST, PRODUCTS, TEST_IDENTITIES } from '../../config/index.ts';
import type { AadhaarField, Application, EntityType, PageKind } from '../../types.ts';
import { PAGE_KINDS } from '../../types.ts';
import { captureWebsite } from '../../logic/capture.ts';
import { DOC_LABEL, ENTITY_LABEL, PAGE_LABEL } from '../../logic/items.ts';
import { REQUIRED_DOCS } from '../../logic/application.ts';
import {
  checkAadhaarFormat, checkCinFormat, checkGstinFormat, checkGstinMatchesPan, checkIfscFormat, checkLlpinFormat,
  checkPanFitsEntity, checkPanFormat, checkUdyamFormat, clean, type Check,
} from '../../logic/validators.ts';
import {
  canSendAadhaarOtp, fetchRegistry, pennyDrop, verifyAadhaarOtp, verifyGstin, verifyPan, verifyUdyam,
} from '../../logic/verifications.ts';
import { now } from '../../storage/store.ts';
import { Button, CheckLine, Facts, Field, formatDate, formatRupees, Select, TextArea, TextInput } from '../../ui/kit.tsx';
import { DocSlotInput } from '../../ui/docs.tsx';

export interface StepProps {
  caseId: string;
  app: Application;
  // Changes the application. Always receives the latest saved copy.
  update: (change: (app: Application) => Application) => void;
}

function Group({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-lg border border-line bg-sheet p-4">
      <legend className="px-1.5 text-[15px] font-bold">{title}</legend>
      {note && <p className="mb-3 text-[13px] text-ink-soft">{note}</p>}
      <div className="space-y-4">{children}</div>
    </fieldset>
  );
}

// An ID field with a "Verify" button and the result of the simulated check under it.
function IdCheck({
  label, value, placeholder, hint, format, warning, button = 'Verify', result, onChange, onVerify,
}: {
  label: string;
  value: string;
  placeholder: string;
  hint?: string;
  format: (value: string) => Check;
  warning?: string;
  button?: string;
  result?: { ok: boolean; text: string };
  onChange: (value: string) => void;
  onVerify: () => void;
}) {
  const formatCheck = value ? format(value) : { ok: false, message: '' };
  return (
    <div>
      <Field label={label} hint={hint} error={value && !formatCheck.ok ? formatCheck.message : undefined} warning={warning}>
        <div className="flex gap-2">
          <TextInput
            value={value}
            placeholder={placeholder}
            className="id-text"
            onChange={(e) => onChange(e.target.value.toUpperCase())}
          />
          <Button onClick={onVerify} disabled={!formatCheck.ok} className="shrink-0">{button}</Button>
        </div>
      </Field>
      {result && <div className="mt-1.5"><CheckLine ok={result.ok}>{result.text}</CheckLine></div>}
    </div>
  );
}

// Aadhaar OTP. The full number lives only in this component while it is on screen.
// What gets saved is the last 4 digits and the result.
function AadhaarOtp({ label, field, onChange }: { label: string; field: AadhaarField; onChange: (field: AadhaarField) => void }) {
  const [number, setNumber] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const format = number ? checkAadhaarFormat(number) : { ok: false, message: '' };
  const digits = number.replace(/\s+/g, '');

  if (field.result?.verified) {
    return (
      <div>
        <p className="mb-1 text-sm font-semibold">{label}</p>
        <CheckLine ok>
          Aadhaar ending <span className="id-text">{field.last4}</span> verified by OTP. Name returned: {field.result.name}.
        </CheckLine>
        <Button variant="quiet" size="sm" className="mt-1" onClick={() => onChange({ last4: '' })}>Use a different number</Button>
      </div>
    );
  }

  function sendOtp() {
    if (canSendAadhaarOtp(digits)) {
      setOtpSent(true);
    } else {
      // The failing test number (and anything not in the test data) ends here.
      onChange({ last4: digits.slice(-4), result: verifyAadhaarOtp(digits, '') });
    }
  }

  return (
    <div>
      <Field
        label={label}
        hint="Demo test numbers start with 0000, for example 0000 1111 0101. Only the last 4 digits are kept."
        error={number && !format.ok ? format.message : undefined}
      >
        <div className="flex gap-2">
          <TextInput
            value={number}
            inputMode="numeric"
            placeholder="0000 1111 0101"
            className="id-text"
            onChange={(e) => {
              setNumber(e.target.value.replace(/[^0-9 ]/g, ''));
              setOtpSent(false);
            }}
          />
          <Button onClick={sendOtp} disabled={!format.ok} className="shrink-0">Send OTP</Button>
        </div>
      </Field>
      {otpSent && (
        <div className="mt-2 rounded-md border border-stamp/30 bg-stamp-soft p-3">
          <p className="text-sm font-semibold text-stamp">Demo OTP: {TEST_IDENTITIES.otp}</p>
          <p className="text-[13px] text-ink-soft">A real OTP would go to the phone linked to the Aadhaar. Here it is shown on screen.</p>
          <div className="mt-2 flex gap-2">
            <TextInput value={otp} inputMode="numeric" placeholder="Enter OTP" className="id-text max-w-40" onChange={(e) => setOtp(e.target.value)} />
            <Button variant="primary" onClick={() => onChange({ last4: digits.slice(-4), result: verifyAadhaarOtp(digits, otp) })}>Verify OTP</Button>
          </div>
        </div>
      )}
      {field.result && !field.result.verified && (
        <div className="mt-1.5"><CheckLine ok={false}>{field.result.message}. Try again or use another test number.</CheckLine></div>
      )}
    </div>
  );
}

// ---------- Step 1 ----------

const LEGAL_NAME_HINT: Record<EntityType, string> = {
  individual: 'Your own name, as on your PAN.',
  proprietor: 'The proprietor’s name, as on the PAN. The shop name goes in the website step.',
  llp: 'The LLP’s registered name.',
  company: 'The company’s registered name.',
  partnership: 'The firm’s name, as on its PAN.',
};

export function Step1({ app, update }: StepProps) {
  return (
    <div className="space-y-5">
      <Group title="Business type">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(ENTITY_LABEL) as EntityType[]).map((type) => (
            <label
              key={type}
              className={`flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2.5 ${
                app.entityType === type ? 'border-stamp bg-stamp-soft font-semibold' : 'border-line hover:bg-paper'
              }`}
            >
              <input
                type="radio"
                name="entityType"
                className="accent-stamp"
                checked={app.entityType === type}
                onChange={() => update((a) => ({ ...a, entityType: type }))}
              />
              {ENTITY_LABEL[type]}
            </label>
          ))}
        </div>
      </Group>
      <Group title="Basics">
        <Field label="Legal name" hint={LEGAL_NAME_HINT[app.entityType]}>
          <TextInput value={app.legalName} onChange={(e) => update((a) => ({ ...a, legalName: e.target.value }))} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contact email">
            <TextInput type="email" value={app.email} onChange={(e) => update((a) => ({ ...a, email: e.target.value }))} />
          </Field>
          <Field label="Contact mobile number" hint="10 digits.">
            <TextInput inputMode="numeric" value={app.phone} onChange={(e) => update((a) => ({ ...a, phone: e.target.value.replace(/[^0-9]/g, '') }))} />
          </Field>
        </div>
      </Group>
    </div>
  );
}

// ---------- Step 2 ----------

const PAN_LABEL: Record<EntityType, string> = {
  individual: 'PAN',
  proprietor: 'Proprietor PAN',
  llp: 'LLP PAN',
  company: 'Company PAN',
  partnership: 'Firm PAN',
};

function registryFacts(r: NonNullable<Application['cin']['result']>, peopleLabel: string) {
  return (
    <div className="mt-2 rounded-md border border-line bg-paper p-3">
      <Facts
        rows={[
          ['Name', r.name],
          ['Status', r.status === 'active' ? 'Active' : 'Struck off'],
          ['Incorporated', formatDate(r.incorporatedOn)],
          [peopleLabel, r.people.join(', ')],
          ['Registered address', r.address],
        ]}
      />
    </div>
  );
}

export function Step2({ caseId, app, update }: StepProps) {
  const type = app.entityType;
  const panFits = app.pan.value && checkPanFormat(app.pan.value).ok ? checkPanFitsEntity(app.pan.value, type) : { ok: true, message: '' };
  const gstinFits =
    app.gstin.value && checkGstinFormat(app.gstin.value).ok ? checkGstinMatchesPan(app.gstin.value, app.pan.value) : { ok: true, message: '' };

  const panField = (
    <IdCheck
      label={PAN_LABEL[type]}
      value={app.pan.value}
      placeholder="AAAAA9999A"
      format={checkPanFormat}
      warning={panFits.ok ? undefined : `${panFits.message} You can continue, but the reviewer will see this.`}
      result={app.pan.result && { ok: app.pan.result.valid, text: app.pan.result.found ? `${app.pan.result.message}. Name on PAN: ${app.pan.result.name}` : app.pan.result.message }}
      onChange={(value) => update((a) => ({ ...a, pan: { value } }))}
      onVerify={() => update((a) => ({ ...a, pan: { value: clean(a.pan.value), result: verifyPan(a.pan.value) } }))}
    />
  );
  const aadhaarField = (label: string) => (
    <AadhaarOtp label={label} field={app.aadhaar} onChange={(aadhaar) => update((a) => ({ ...a, aadhaar }))} />
  );
  const gstinField = (label: string) => (
    <IdCheck
      label={label}
      value={app.gstin.value}
      placeholder="99AAAAA9999A1Z9"
      format={checkGstinFormat}
      warning={gstinFits.ok ? undefined : `${gstinFits.message} You can continue, but the reviewer will see this.`}
      result={app.gstin.result && { ok: app.gstin.result.active, text: app.gstin.result.found ? `${app.gstin.result.message}. Legal name: ${app.gstin.result.legalName}. Trade name: ${app.gstin.result.tradeName}` : app.gstin.result.message }}
      onChange={(value) => update((a) => ({ ...a, gstin: { value } }))}
      onVerify={() => update((a) => ({ ...a, gstin: { value: clean(a.gstin.value), result: verifyGstin(a.gstin.value) } }))}
    />
  );
  const udyamField = (label: string) => (
    <IdCheck
      label={label}
      value={app.udyam.value}
      placeholder="UDYAM-XX-00-0000000"
      format={checkUdyamFormat}
      result={app.udyam.result && { ok: app.udyam.result.found, text: app.udyam.result.found ? `${app.udyam.result.message}: ${app.udyam.result.name} (${app.udyam.result.enterpriseType})` : app.udyam.result.message }}
      onChange={(value) => update((a) => ({ ...a, udyam: { value } }))}
      onVerify={() => update((a) => ({ ...a, udyam: { value: clean(a.udyam.value), result: verifyUdyam(a.udyam.value) } }))}
    />
  );
  const docField = (slot: keyof Application['docs'], label = DOC_LABEL[slot]) => (
    <div>
      <p className="mb-1 text-sm font-semibold">{label}</p>
      <DocSlotInput caseId={caseId} slot={slot} docs={app.docs[slot]} onChange={(docs) => update((a) => ({ ...a, docs: { ...a.docs, [slot]: docs } }))} />
    </div>
  );
  const signatoryGroup = (
    <Group title="Authorised signatory" note="The person who signs for the business. They must appear in the registry record.">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name">
          <TextInput value={app.signatory.name} onChange={(e) => update((a) => ({ ...a, signatory: { ...a.signatory, name: e.target.value } }))} />
        </Field>
        <Field label="Designation">
          <TextInput value={app.signatory.designation} placeholder={type === 'llp' ? 'Designated Partner' : 'Director'} onChange={(e) => update((a) => ({ ...a, signatory: { ...a.signatory, designation: e.target.value } }))} />
        </Field>
      </div>
      <IdCheck
        label="Signatory PAN"
        value={app.signatory.pan.value}
        placeholder="AAAAA9999A"
        format={checkPanFormat}
        result={app.signatory.pan.result && { ok: app.signatory.pan.result.valid, text: app.signatory.pan.result.found ? `${app.signatory.pan.result.message}. Name on PAN: ${app.signatory.pan.result.name}` : app.signatory.pan.result.message }}
        onChange={(value) => update((a) => ({ ...a, signatory: { ...a.signatory, pan: { value } } }))}
        onVerify={() => update((a) => ({ ...a, signatory: { ...a.signatory, pan: { value: clean(a.signatory.pan.value), result: verifyPan(a.signatory.pan.value) } } }))}
      />
      <AadhaarOtp label="Signatory Aadhaar OTP" field={app.signatory.aadhaar} onChange={(aadhaar) => update((a) => ({ ...a, signatory: { ...a.signatory, aadhaar } }))} />
    </Group>
  );

  return (
    <div className="space-y-5">
      {type === 'individual' && (
        <Group title="Your identity">
          {panField}
          {aadhaarField('Aadhaar OTP')}
        </Group>
      )}

      {type === 'proprietor' && (
        <>
          <Group title="Proprietor’s identity">
            {panField}
            {aadhaarField('Proprietor Aadhaar OTP')}
          </Group>
          <Group title="Business proof" note="Give at least one: a GSTIN, a Udyam number or a document such as a shop licence.">
            {gstinField('GSTIN')}
            {udyamField('Udyam number')}
            {docField('business_proof', 'Other business proof document')}
          </Group>
        </>
      )}

      {type === 'llp' && (
        <>
          <Group title="LLP registration">
            <IdCheck
              label="LLPIN"
              value={app.llpin.value}
              placeholder="AAA-1234"
              format={checkLlpinFormat}
              button="Fetch from registry"
              result={app.llpin.result && { ok: app.llpin.result.status === 'active', text: app.llpin.result.message }}
              onChange={(value) => update((a) => ({ ...a, llpin: { value } }))}
              onVerify={() => update((a) => ({ ...a, llpin: { value: clean(a.llpin.value), result: fetchRegistry('llpin', a.llpin.value) } }))}
            />
            {app.llpin.result?.found && registryFacts(app.llpin.result, 'Partners')}
            {panField}
            {docField('llp_deed')}
          </Group>
          <Group title="Optional registrations">
            {gstinField('GSTIN (optional)')}
            {udyamField('Udyam number (optional)')}
          </Group>
          {signatoryGroup}
        </>
      )}

      {type === 'company' && (
        <>
          <Group title="Company registration">
            <IdCheck
              label="CIN"
              value={app.cin.value}
              placeholder="U00000XX2021PTC000000"
              format={checkCinFormat}
              button="Fetch from registry"
              result={app.cin.result && { ok: app.cin.result.status === 'active', text: app.cin.result.message }}
              onChange={(value) => update((a) => ({ ...a, cin: { value } }))}
              onVerify={() => update((a) => ({ ...a, cin: { value: clean(a.cin.value), result: fetchRegistry('cin', a.cin.value) } }))}
            />
            {app.cin.result?.found && registryFacts(app.cin.result, 'Directors')}
            {panField}
            {docField('moa')}
            {docField('aoa')}
          </Group>
          <Group title="Optional registrations">{gstinField('GSTIN (optional)')}</Group>
          {signatoryGroup}
        </>
      )}

      {type === 'partnership' && (
        <>
          <Group title="Firm registration">
            {panField}
            {docField('partnership_deed')}
          </Group>
          <Group title="Partners" note="Name and PAN of every partner. At least two.">
            {app.partners.map((partner, i) => (
              <div key={i} className="grid gap-3 rounded-md border border-line p-3 sm:grid-cols-[1fr_1.2fr_auto] sm:items-start">
                <Field label={`Partner ${i + 1} name`}>
                  <TextInput
                    value={partner.name}
                    onChange={(e) => update((a) => ({ ...a, partners: a.partners.map((p, j) => (j === i ? { ...p, name: e.target.value } : p)) }))}
                  />
                </Field>
                <IdCheck
                  label="PAN"
                  value={partner.pan.value}
                  placeholder="AAAAA9999A"
                  format={checkPanFormat}
                  result={partner.pan.result && { ok: partner.pan.result.valid, text: partner.pan.result.found ? `Name on PAN: ${partner.pan.result.name}` : partner.pan.result.message }}
                  onChange={(value) => update((a) => ({ ...a, partners: a.partners.map((p, j) => (j === i ? { ...p, pan: { value } } : p)) }))}
                  onVerify={() => update((a) => ({ ...a, partners: a.partners.map((p, j) => (j === i ? { ...p, pan: { value: clean(p.pan.value), result: verifyPan(p.pan.value) } } : p)) }))}
                />
                {app.partners.length > 2 && (
                  <Button variant="quiet" size="sm" className="sm:mt-7" onClick={() => update((a) => ({ ...a, partners: a.partners.filter((_, j) => j !== i) }))}>
                    Remove
                  </Button>
                )}
              </div>
            ))}
            <Button size="sm" onClick={() => update((a) => ({ ...a, partners: [...a.partners, { name: '', pan: { value: '' } }] }))}>Add another partner</Button>
          </Group>
          <Group title="Authorised partner" note="The partner who signs for the firm proves their identity by Aadhaar OTP.">
            {aadhaarField('Authorised partner Aadhaar OTP')}
          </Group>
          <Group title="Optional registrations">{gstinField('GSTIN (optional)')}</Group>
        </>
      )}

      <Group title="Other documents (optional)" note="Anything else you want the reviewer to see.">
        <DocSlotInput caseId={caseId} slot="other" docs={app.docs.other} onChange={(docs) => update((a) => ({ ...a, docs: { ...a.docs, other: docs } }))} />
      </Group>
      {REQUIRED_DOCS[type].length > 0 && (
        <p className="text-[13px] text-ink-soft">Sample documents are bundled with the demo and watermarked SAMPLE.</p>
      )}
    </div>
  );
}

// ---------- Step 3 ----------

// Captures the website and fills in any link fields that are still empty.
export async function captureIntoApplication(websiteUrl: string, update: StepProps['update']): Promise<void> {
  const capture = await captureWebsite(websiteUrl, now());
  update((a) => {
    const links = { ...a.links };
    for (const page of capture.pages) {
      if (page.kind !== 'home' && page.kind !== 'other' && !links[page.kind]) links[page.kind] = page.url;
    }
    return { ...a, capture, links };
  });
}

export function Step3({ app, update }: StepProps) {
  const [busy, setBusy] = useState(false);

  async function capture() {
    if (!app.websiteUrl.trim()) return;
    setBusy(true);
    await captureIntoApplication(app.websiteUrl, update);
    setBusy(false);
  }
  const capturedCount = app.capture?.pages.length ?? 0;

  return (
    <div className="space-y-5">
      <Group title="Where you sell">
        <Field label="Merchant or brand name" hint="The name customers see.">
          <TextInput value={app.brandName} onChange={(e) => update((a) => ({ ...a, brandName: e.target.value }))} />
        </Field>
        <Field
          label="Website address"
          hint="Demo websites end in .demo (for example https://teapot-tales.demo) and can be captured. Any other address is saved as a link only."
        >
          <div className="flex gap-2">
            <TextInput
              value={app.websiteUrl}
              placeholder="https://"
              onChange={(e) => update((a) => ({ ...a, websiteUrl: e.target.value, capture: undefined }))}
              onBlur={() => { if (!app.capture) void capture(); }}
            />
            <Button onClick={capture} disabled={busy || !app.websiteUrl.trim()} className="shrink-0">
              {busy ? 'Reading…' : app.capture ? 'Read again' : 'Read my website'}
            </Button>
          </div>
        </Field>
        {app.capture && (
          <CheckLine ok={app.capture.status === 'captured'}>
            {app.capture.status === 'captured'
              ? `We read ${capturedCount} page(s) and filled in the links we could find below. Check them and correct any that are wrong.`
              : app.capture.note}
          </CheckLine>
        )}
        <Field label="App link (optional)" hint="Play Store or App Store link, if you sell through an app.">
          <TextInput value={app.appLink} placeholder="https://" onChange={(e) => update((a) => ({ ...a, appLink: e.target.value }))} />
        </Field>
      </Group>
      <Group title="Links to your pages" note="Reviewers open each of these. Only the products or services link is compulsory, but missing policy pages slow down approval.">
        <div className="grid gap-4 sm:grid-cols-2">
          {PAGE_KINDS.map((kind: PageKind) => (
            <Field key={kind} label={PAGE_LABEL[kind]}>
              <TextInput
                value={app.links[kind]}
                placeholder="https://"
                onChange={(e) => update((a) => ({ ...a, links: { ...a.links, [kind]: e.target.value } }))}
              />
            </Field>
          ))}
        </div>
      </Group>
    </div>
  );
}

// ---------- Step 4 ----------

export function Step4({ caseId, app, update }: StepProps) {
  const sameAddress = app.operatingAddress === app.registeredAddress && app.registeredAddress !== '';
  const number = (value: string) => Number(value.replace(/[^0-9]/g, '')) || 0;
  return (
    <div className="space-y-5">
      <Group title="Your business">
        <Field label="What do you sell, and to whom?">
          <TextArea value={app.description} onChange={(e) => update((a) => ({ ...a, description: e.target.value }))} />
        </Field>
        <Field label="Business category" hint="Pick the closest one. The reviewer sets the final category code.">
          <Select value={app.category} onChange={(e) => update((a) => ({ ...a, category: e.target.value }))}>
            <option value="">Choose a category</option>
            {MCC_LIST.map((m) => (
              <option key={m.code} value={m.code}>{m.description}</option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Expected monthly volume (₹)" hint={app.monthlyVolume ? formatRupees(app.monthlyVolume) + ' a month' : undefined}>
            <TextInput inputMode="numeric" value={app.monthlyVolume || ''} onChange={(e) => update((a) => ({ ...a, monthlyVolume: number(e.target.value) }))} />
          </Field>
          <Field label="Average ticket size (₹)" hint="The typical value of one order.">
            <TextInput inputMode="numeric" value={app.avgTicket || ''} onChange={(e) => update((a) => ({ ...a, avgTicket: number(e.target.value) }))} />
          </Field>
        </div>
      </Group>
      <Group title="Addresses">
        <Field label="Registered address">
          <TextArea
            rows={2}
            value={app.registeredAddress}
            onChange={(e) => update((a) => ({ ...a, registeredAddress: e.target.value, operatingAddress: sameAddress ? e.target.value : a.operatingAddress }))}
          />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="accent-stamp"
            checked={sameAddress}
            onChange={(e) => update((a) => ({ ...a, operatingAddress: e.target.checked ? a.registeredAddress : '' }))}
          />
          Operating address is the same
        </label>
        {!sameAddress && (
          <Field label="Operating address" hint="Where the business actually runs from.">
            <TextArea rows={2} value={app.operatingAddress} onChange={(e) => update((a) => ({ ...a, operatingAddress: e.target.value }))} />
          </Field>
        )}
      </Group>
      <Group title="Products you want" note="The reviewer decides which of these can be switched on.">
        <div className="grid gap-2 sm:grid-cols-2">
          {PRODUCTS.map((product) => (
            <label key={product.id} className="flex items-center gap-2 rounded-md border border-line px-3 py-2">
              <input
                type="checkbox"
                className="accent-stamp"
                checked={app.products.includes(product.id)}
                onChange={(e) =>
                  update((a) => ({ ...a, products: e.target.checked ? [...a.products, product.id] : a.products.filter((p) => p !== product.id) }))
                }
              />
              {product.name}
            </label>
          ))}
        </div>
        {app.products.includes('international') && (
          <div>
            <p className="mb-1 text-sm font-semibold">{DOC_LABEL.iec}</p>
            <p className="mb-2 text-[13px] text-ink-soft">International payments need an Import Export Code certificate.</p>
            <DocSlotInput caseId={caseId} slot="iec" docs={app.docs.iec} onChange={(docs) => update((a) => ({ ...a, docs: { ...a.docs, iec: docs } }))} />
          </div>
        )}
      </Group>
    </div>
  );
}

// ---------- Step 5 ----------

export function Step5({ app, update }: StepProps) {
  const bank = app.bank;
  const set = (patch: Partial<Application['bank']>) => update((a) => ({ ...a, bank: { ...a.bank, ...patch, result: undefined } }));
  const mismatch = bank.accountNumberAgain !== '' && bank.accountNumber !== bank.accountNumberAgain;
  const ifscCheck = bank.ifsc ? checkIfscFormat(bank.ifsc) : { ok: true, message: '' };
  const canVerify = /^[0-9]{9,18}$/.test(bank.accountNumber) && !mismatch && bank.accountNumberAgain !== '' && checkIfscFormat(bank.ifsc).ok;
  return (
    <div className="space-y-5">
      <Group title="Settlement account" note="Money from your sales is paid into this account. Use invented bank codes only, such as DEMO0000101.">
        <Field label="Account holder name" hint="Filled in from your legal name. It should match the name at the bank.">
          <TextInput value={bank.holderName} onChange={(e) => set({ holderName: e.target.value })} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Account number">
            <TextInput inputMode="numeric" className="id-text" value={bank.accountNumber} onChange={(e) => set({ accountNumber: e.target.value.replace(/[^0-9]/g, '') })} />
          </Field>
          <Field label="Account number again" error={mismatch ? 'The two account numbers do not match.' : undefined}>
            <TextInput inputMode="numeric" className="id-text" value={bank.accountNumberAgain} onChange={(e) => set({ accountNumberAgain: e.target.value.replace(/[^0-9]/g, '') })} />
          </Field>
        </div>
        <Field label="IFSC" error={ifscCheck.ok ? undefined : ifscCheck.message}>
          <TextInput className="id-text max-w-60" placeholder="DEMO0000101" value={bank.ifsc} onChange={(e) => set({ ifsc: e.target.value.toUpperCase() })} />
        </Field>
        <div>
          <Button
            variant={bank.result ? 'plain' : 'primary'}
            disabled={!canVerify}
            onClick={() => update((a) => ({ ...a, bank: { ...a.bank, result: pennyDrop(a.bank.accountNumber, a.bank.ifsc, a.bank.holderName || a.legalName) } }))}
          >
            Verify account
          </Button>
          <p className="mt-1 text-[13px] text-ink-soft">A simulated penny drop: ₹1 is “sent” and the bank returns the account holder’s name.</p>
        </div>
        {bank.result && (
          <div className="rounded-md border border-line bg-paper p-3">
            <CheckLine ok={bank.result.verified}>{bank.result.message}</CheckLine>
            {bank.result.verified && (
              <div className="mt-2">
                <Facts
                  rows={[
                    ['Bank', bank.result.bankName],
                    ['Name at bank', bank.result.nameAtBank],
                    ['Name match', `${bank.result.nameMatch}%`],
                  ]}
                />
              </div>
            )}
          </div>
        )}
      </Group>
    </div>
  );
}
