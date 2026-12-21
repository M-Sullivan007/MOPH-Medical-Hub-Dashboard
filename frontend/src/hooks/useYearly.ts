import { useMemo, useRef, useState } from 'react';
import { ApiError, calculate } from '../api/client';
import { REFERENCE_CASE } from '../content/introduction';
import { sameValues } from '../lib/scenario';
import { emptyPercentTexts, evaluateAllocation, sameBps, YEAR_COUNT, yearInputs, type HubSplit } from '../lib/yearly';
import type { CalculationResponse, InputValues } from '../types';
import type { Scenario, Status } from './useScenario';

export interface YearlyResult {
  basis: InputValues; // the Stage-1 budgets these years were split from
  splits: Record<string, HubSplit>; // percentages and amounts that were calculated
  years: CalculationResponse[]; // Year 1–3, each a separate SAM run
}

/** The R&D-led reference case, calculated once by the SAM engine (its inputs never change). */
export type ReferenceState =
  | { status: 'idle' | 'loading' }
  | { status: 'success'; response: CalculationResponse }
  | { status: 'error'; error: string };

/**
 * Stage 2: splits the budgets of the last *current* Stage-1 calculation into three years and runs
 * the ordinary calculate() once per year. Each run is independent: the browser engine is a pure
 * function, and the Excel engine uses a fresh copy of the original workbook per run. In each hub the
 * user types any two years and the empty third year is calculated (lib/yearly.ts). This hook never
 * touches the Stage-1 result.
 */
export function useYearly(s: Scenario) {
  const hubIds = useMemo(() => s.fields.map((f) => f.id), [s.fields]);
  const [texts, setTexts] = useState<Record<string, string>>(() => emptyPercentTexts(hubIds));
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<YearlyResult | null>(null);
  const [reference, setReference] = useState<ReferenceState>({ status: 'idle' });
  const referenceRun = useRef<Promise<CalculationResponse> | null>(null);

  // Budgets come only from a Stage-1 result that matches the inputs on screen.
  const basis = s.lastSuccess && !s.outdated ? s.lastSuccess.inputs : null;
  const evaluation = useMemo(
    () => (basis ? evaluateAllocation(hubIds, basis, texts) : null), [hubIds, basis, texts]);

  // A result is shown only for the same Stage-1 budgets and the same yearly split.
  const current = result !== null && basis !== null && evaluation?.splits != null
    && sameValues(s.fields, result.basis, basis) && sameBps(result.splits, evaluation.splits);
  const stale = result !== null && !current;

  function setText(key: string, text: string) {
    setTexts((t) => ({ ...t, [key]: text }));
  }

  /** Runs the reference case once (shared by the page-open effect and the yearly run). */
  function ensureReference(): Promise<CalculationResponse> {
    if (!referenceRun.current) {
      setReference({ status: 'loading' });
      referenceRun.current = calculate({ ...REFERENCE_CASE.budgets }).then(
        (response) => { setReference({ status: 'success', response }); return response; },
        (e) => {
          referenceRun.current = null; // allow a retry later
          setReference({ status: 'error', error: (e instanceof ApiError ? e : new ApiError(String(e))).message });
          throw e;
        },
      );
    }
    return referenceRun.current;
  }

  /** Called when the yearly page opens; skipped while another calculation is running. */
  function loadReference() {
    if (reference.status === 'idle' && status !== 'loading' && s.status !== 'loading') {
      ensureReference().catch(() => undefined);
    }
  }

  /** All-or-nothing: yearly results are stored only if all three runs succeed. */
  async function run(): Promise<boolean> {
    if (!basis || !evaluation?.splits || status === 'loading' || s.status === 'loading') return false;
    const sentBasis = { ...basis };
    const splits = evaluation.splits;
    setStatus('loading');
    setError(null);
    try {
      await referenceRun.current?.catch(() => undefined); // never two runs at once
      const years: CalculationResponse[] = [];
      for (let y = 0; y < YEAR_COUNT; y++) years.push(await calculate(yearInputs(splits, y))); // one at a time
      setResult({ basis: sentBasis, splits, years });
      setStatus('success');
      if (!referenceRun.current) ensureReference().catch(() => undefined);
      return true;
    } catch (e) {
      setError((e instanceof ApiError ? e : new ApiError(String(e))).message);
      setStatus('error');
      return false;
    }
  }

  return {
    hubIds, texts, setText, basis, evaluation, status, error,
    result: current ? result : null, stale, run, reference, loadReference,
  };
}

export type Yearly = ReturnType<typeof useYearly>;
