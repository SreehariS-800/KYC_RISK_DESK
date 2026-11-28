// The demo's memory.
// All cases and the rules text are kept in one object, saved to the browser's
// localStorage after every change. Nothing is sent anywhere.

import { useSyncExternalStore } from 'react';
import { DEFAULT_RULES_YAML } from '../config/index.ts';
import type { Case } from '../types.ts';
import { newCase } from '../logic/caseActions.ts';
import { captureWebsite } from '../logic/capture.ts';
import { buildSeedCases } from './seed.ts';
import { deleteAllFiles } from './files.ts';

// v2 started when the placeholder rules were replaced by the owner's rules,
// so browsers holding the old placeholder rules start fresh once.
// Later rule changes are picked up without changing this name: see initStore.
const STORAGE_KEY = 'kycdesk.v2';

export interface State {
  ready: boolean; // false while the seed data is being prepared
  cases: Case[];
  rulesYaml: string;
}

let state: State = { ready: false, cases: [], rulesYaml: DEFAULT_RULES_YAML };
const listeners = new Set<() => void>();

function setState(next: State): void {
  state = next;
  if (next.ready) {
    // shippedRules remembers which rules.yaml this browser last saw, so a later
    // change to the file can be told apart from an edit made by the visitor.
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ cases: next.cases, rulesYaml: next.rulesYaml, shippedRules: DEFAULT_RULES_YAML }),
    );
  }
  listeners.forEach((listener) => listener());
}

export function getState(): State {
  return state;
}

// React hook: components that call this re-draw whenever the data changes.
export function useStore(): State {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

export function useCase(id: string | undefined): Case | undefined {
  return useStore().cases.find((c) => c.id === id);
}

export function now(): string {
  return new Date().toISOString();
}

// Loads saved data, or builds the seed cases on the first visit.
export async function initStore(): Promise<void> {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved) as { cases: Case[]; rulesYaml?: string; shippedRules?: string };
      // If the visitor never edited the rules (saved rules = the shipped rules they
      // last saw), follow the current src/config/rules.yaml. If they did edit them
      // on the Rules page, keep their edit. Saved cases are kept either way.
      const visitorEdited = parsed.rulesYaml !== undefined && parsed.rulesYaml !== parsed.shippedRules;
      setState({ ready: true, cases: parsed.cases, rulesYaml: visitorEdited ? parsed.rulesYaml! : DEFAULT_RULES_YAML });
      return;
    } catch {
      // Saved data is unreadable. Fall through and start fresh.
    }
  }
  await resetDemo();
}

// "Reset demo data": wipe everything and seed again.
export async function resetDemo(): Promise<void> {
  setState({ ...state, ready: false });
  localStorage.removeItem(STORAGE_KEY);
  await deleteAllFiles().catch(() => undefined);
  const cases = await buildSeedCases(new Date(), captureWebsite);
  setState({ ready: true, cases, rulesYaml: DEFAULT_RULES_YAML });
}

// Starts a new draft application and returns it.
export function createDraft(): Case {
  const highest = state.cases.reduce((max, c) => Math.max(max, Number(c.id.replace('KYC-', '')) || 0), 1000);
  const draft = newCase(`KYC-${highest + 1}`, now());
  setState({ ...state, cases: [...state.cases, draft] });
  return draft;
}

// Applies a change to one case. "change" is one of the functions in logic/caseActions.ts.
export function updateCase(id: string, change: (c: Case) => Case): void {
  setState({ ...state, cases: state.cases.map((c) => (c.id === id ? change(c) : c)) });
}

export function setRulesYaml(text: string): void {
  setState({ ...state, rulesYaml: text });
}
