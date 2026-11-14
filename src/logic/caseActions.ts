// Everything that can happen to a case, as small functions.
// Each one takes a case and returns a NEW case. The old one is never changed.
// Each one also writes a line in the activity log.

import type { Actor, Application, Capture, Case, CustomRequest, DocRef, ItemState, ItemStatus } from '../types.ts';
import { emptyApplication } from './application.ts';
import { actionRequiredEmail, activatedEmail, rejectedEmail, submittedEmail } from './emails.ts';
import { ITEM_STATUS_LABEL, listItems } from './items.ts';
import { rejectReasonLabel } from '../config/index.ts';

function copy(c: Case): Case {
  return structuredClone(c);
}
function log(c: Case, now: string, actor: Actor, text: string): void {
  c.log.push({ at: now, actor, text });
}
function setItem(c: Case, key: string, status: ItemStatus, now: string, actor: Actor, note?: string): ItemState {
  const state: ItemState = c.items[key] ?? { status: 'not_provided', history: [] };
  state.status = status;
  state.history.push({ at: now, actor, status, note });
  c.items[key] = state;
  return state;
}

// A blank draft case.
export function newCase(id: string, now: string): Case {
  return {
    id,
    createdAt: now,
    status: 'draft',
    app: emptyApplication(),
    items: {},
    customRequests: [],
    mcc: '',
    npciMcc: '',
    riskReview: { reviewed: false, note: '' },
    activatedProducts: [],
    emails: [],
    log: [{ at: now, actor: 'merchant', text: 'Application started' }],
    resubmissionCount: 0,
    formStep: 1,
  };
}

// Brings the item list in line with what the merchant has provided:
//  - something provided and never reviewed  -> Submitted
//  - nothing provided                       -> Not provided
// Items already Approved, Rejected or Not required are left alone.
export function syncItems(c: Case, now: string): void {
  const defs = listItems(c);
  const keys = new Set(defs.map((d) => d.key));
  for (const key of Object.keys(c.items)) if (!keys.has(key)) delete c.items[key];
  for (const def of defs) {
    const state = c.items[def.key];
    if (!state) {
      c.items[def.key] = { status: 'not_provided', history: [] };
      if (def.provided) setItem(c, def.key, 'submitted', now, 'merchant');
    } else if (def.provided && state.status === 'not_provided') {
      setItem(c, def.key, 'submitted', now, 'merchant');
    } else if (!def.provided && state.status === 'submitted') {
      setItem(c, def.key, 'not_provided', now, 'merchant');
    }
  }
}

// Merchant saves the form (draft or a fix).
export function saveApplication(c: Case, app: Application, formStep: number): Case {
  const next = copy(c);
  next.app = structuredClone(app);
  next.formStep = formStep;
  return next;
}

// Merchant presses "Submit application".
export function submitApplication(c: Case, now: string): Case {
  const next = copy(c);
  next.status = 'submitted';
  next.submittedAt = now;
  syncItems(next, now);
  log(next, now, 'merchant', 'Application submitted');
  next.emails.push(submittedEmail(next, now));
  log(next, now, 'system', 'Email generated: application received');
  return next;
}

// Agent presses Approve, Not required or Reject on one item.
export function decideItem(
  c: Case,
  key: string,
  decision: { status: 'approved' | 'not_required' | 'rejected'; reasonCode?: string; note?: string },
  now: string,
): Case {
  const next = copy(c);
  const def = listItems(next).find((d) => d.key === key);
  const state = setItem(next, key, decision.status, now, 'agent', decision.note);
  state.fixed = false;
  if (decision.status === 'rejected') {
    state.reasonCode = decision.reasonCode;
    state.note = decision.note;
  } else {
    state.reasonCode = undefined;
    state.note = undefined;
  }
  const reason = decision.status === 'rejected' ? ` (${rejectReasonLabel(decision.reasonCode)})` : '';
  log(next, now, 'agent', `${def?.label ?? key}: ${ITEM_STATUS_LABEL[decision.status]}${reason}`);
  return next;
}

// Agent presses "Mark empty optional items as Not required".
export function markEmptyOptionalNotRequired(c: Case, now: string): Case {
  const next = copy(c);
  let count = 0;
  for (const def of listItems(next)) {
    if (def.optional && !def.provided && next.items[def.key]?.status === 'not_provided') {
      setItem(next, def.key, 'not_required', now, 'agent');
      count++;
    }
  }
  if (count > 0) log(next, now, 'agent', `${count} empty optional item(s) marked Not required`);
  return next;
}

// Agent sets the MCC and the NPCI MCC.
export function setMcc(c: Case, mcc: string, npciMcc: string, now: string): Case {
  const next = copy(c);
  next.mcc = mcc;
  next.npciMcc = npciMcc;
  log(next, now, 'agent', `MCC set to ${mcc || 'none'}, NPCI MCC set to ${npciMcc || 'none'}`);
  return next;
}

// Agent presses "Capture again" on the website. The new snapshot replaces the old one.
export function recordCapture(c: Case, capture: Capture, now: string): Case {
  const next = copy(c);
  next.app.capture = capture;
  log(next, now, 'agent', `Website captured again: ${capture.note}`);
  return next;
}

// Agent raises a free-text request to the merchant.
export function raiseCustomRequest(c: Case, message: string, now: string): Case {
  const next = copy(c);
  const request: CustomRequest = { id: String(next.customRequests.length + 1), message, raisedAt: now };
  next.customRequests.push(request);
  next.items[`custom_${request.id}`] = { status: 'not_provided', history: [] };
  log(next, now, 'agent', `Request raised: ${message}`);
  return next;
}

// Merchant answers a request with text, a link or a file. The item becomes Submitted.
export function replyCustomRequest(
  c: Case,
  requestId: string,
  reply: { text: string; link: string; doc?: DocRef },
  now: string,
): Case {
  const next = copy(c);
  const request = next.customRequests.find((r) => r.id === requestId);
  if (!request) return next;
  request.reply = { ...reply, at: now };
  setItem(next, `custom_${requestId}`, 'submitted', now, 'merchant');
  log(next, now, 'merchant', `Replied to request: ${request.message}`);
  return next;
}

// Can the agent send the case back? Yes when any item is Rejected or a request is waiting for a reply.
export function canSendBack(c: Case): boolean {
  if (c.status !== 'submitted' && c.status !== 'resubmitted') return false;
  const anyRejected = Object.values(c.items).some((s) => s.status === 'rejected');
  const anyOpenRequest = c.customRequests.some((r) => !r.reply);
  return anyRejected || anyOpenRequest;
}

// Agent presses "Send back to merchant".
export function sendBack(c: Case, now: string): Case {
  const next = copy(c);
  next.status = 'action_required';
  log(next, now, 'agent', 'Case sent back to merchant');
  next.emails.push(actionRequiredEmail(next, now));
  log(next, now, 'system', 'Email generated: action required');
  return next;
}

// Merchant saved a fix for some rejected items. They wait as "fixed" until Resubmit is pressed.
export function markItemsFixed(c: Case, keys: string[], now: string): Case {
  const next = copy(c);
  const defs = listItems(next);
  for (const key of keys) {
    const state = next.items[key];
    if (state?.status === 'rejected') {
      state.fixed = true;
      log(next, now, 'merchant', `Fixed: ${defs.find((d) => d.key === key)?.label ?? key}`);
    }
  }
  return next;
}

// What still stops the merchant from resubmitting?
export function resubmitBlockers(c: Case): string[] {
  const blockers: string[] = [];
  for (const def of listItems(c)) {
    const state = c.items[def.key];
    if (state?.status === 'rejected' && !state.fixed) blockers.push(`Fix: ${def.label}`);
  }
  for (const request of c.customRequests) {
    if (!request.reply) blockers.push(`Reply to: ${request.message}`);
  }
  return blockers;
}

// Merchant presses "Resubmit". Fixed items go back to Submitted. Their history is kept.
export function resubmit(c: Case, now: string): Case {
  const next = copy(c);
  for (const [key, state] of Object.entries(next.items)) {
    if (state.status === 'rejected' && state.fixed) {
      setItem(next, key, 'submitted', now, 'merchant', 'Fixed and resubmitted');
      state.fixed = false;
    }
  }
  syncItems(next, now);
  next.status = 'resubmitted';
  next.resubmissionCount += 1;
  log(next, now, 'merchant', 'Application resubmitted');
  return next;
}

// Agent presses "Reject application". This is final.
export function rejectApplication(c: Case, reasonCode: string, note: string, now: string): Case {
  const next = copy(c);
  next.status = 'rejected';
  next.decidedAt = now;
  next.rejection = { reasonCode, note };
  log(next, now, 'agent', `Application rejected (${rejectReasonLabel(reasonCode)})`);
  next.emails.push(rejectedEmail(next, now));
  log(next, now, 'system', 'Email generated: application rejected');
  return next;
}

// Agent ticks or unticks "Risk reviewed". A note is mandatory when ticking.
export function setRiskReview(c: Case, reviewed: boolean, note: string, now: string): Case {
  const next = copy(c);
  next.riskReview = { reviewed: reviewed && note.trim().length > 0, note };
  log(next, now, 'agent', next.riskReview.reviewed ? `Risk reviewed: ${note}` : 'Risk review cleared');
  return next;
}

// Agent presses "Activate". The activation gate (activationGate.ts) must be passed before calling this.
export function activate(c: Case, productIds: string[], now: string): Case {
  const next = copy(c);
  next.status = 'activated';
  next.decidedAt = now;
  next.activatedProducts = [...productIds];
  log(next, now, 'agent', `Activated with products: ${productIds.join(', ')}`);
  next.emails.push(activatedEmail(next, now));
  log(next, now, 'system', 'Email generated: account activated');
  return next;
}
