// Email texts. Nothing is ever sent.
// These are generated and shown in the merchant's inbox inside the demo.

import { PRODUCTS, rejectReasonLabel } from '../config/index.ts';
import type { Case, Email } from '../types.ts';
import { listItems } from './items.ts';

const SIGN_OFF = '\n\nOnboarding team\nDemo Payments (a made-up payment aggregator)';

function make(c: Case, kind: Email['kind'], now: string, subject: string, body: string): Email {
  return { id: `${c.id}-mail-${c.emails.length + 1}`, at: now, kind, subject, body: body + SIGN_OFF };
}

export function submittedEmail(c: Case, now: string): Email {
  return make(
    c, 'submitted', now,
    `We have received your application ${c.id}`,
    `Hello ${c.app.legalName},\n\nThank you for applying. Your application ${c.id} is now with our onboarding team.\n\nWe will review your identity, documents, website and bank account. If anything is missing we will write to you with the exact item and the reason.`,
  );
}

export function actionRequiredEmail(c: Case, now: string): Email {
  const defs = listItems(c);
  const lines: string[] = [];
  for (const def of defs) {
    const state = c.items[def.key];
    if (state?.status === 'rejected') {
      lines.push(`- ${def.label}: ${rejectReasonLabel(state.reasonCode)}${state.note ? `. ${state.note}` : ''}`);
    }
  }
  for (const request of c.customRequests) {
    if (!request.reply) lines.push(`- Request from our team: ${request.message}`);
  }
  return make(
    c, 'action_required', now,
    `Action needed on your application ${c.id}`,
    `Hello ${c.app.legalName},\n\nWe reviewed your application and need you to fix the items below.\n\n${lines.join('\n')}\n\nOpen your dashboard, fix each item and press "Resubmit".`,
  );
}

export function activatedEmail(c: Case, now: string): Email {
  const names = c.activatedProducts.map((id) => PRODUCTS.find((p) => p.id === id)?.name ?? id);
  return make(
    c, 'activated', now,
    `Your account is active: ${c.id}`,
    `Hello ${c.app.legalName},\n\nGood news. Your application is approved and these products are now active:\n\n${names.map((n) => `- ${n}`).join('\n')}\n\nYou can start accepting payments.`,
  );
}

export function rejectedEmail(c: Case, now: string): Email {
  return make(
    c, 'rejected', now,
    `Update on your application ${c.id}`,
    `Hello ${c.app.legalName},\n\nWe are unable to approve your application.\n\nReason: ${rejectReasonLabel(c.rejection?.reasonCode)}${c.rejection?.note ? `. ${c.rejection.note}` : ''}\n\nThis decision is final for this application.`,
  );
}
