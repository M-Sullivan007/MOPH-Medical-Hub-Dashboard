import { useMemo, useState } from 'react';
import { ApiError, calculate } from '../api/client';
import { defaultTexts, isBaseCase, isOutdated, parseAll, totalOf, validValues } from '../lib/scenario';
import type { CalculationResponse, DashboardConfig, InputValues } from '../types';

export type Status = 'idle' | 'loading' | 'success' | 'error';

export interface LastSuccess {
  inputs: InputValues; // exactly the values that were calculated
  response: CalculationResponse;
}

export function useScenario(config: DashboardConfig) {
  const fields = config.inputs;
  const [texts, setTexts] = useState<Record<string, string>>(() => defaultTexts(fields));
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({});
  const [lastSuccess, setLastSuccess] = useState<LastSuccess | null>(null);
  const [resetNotice, setResetNotice] = useState(false);

  const parsed = useMemo(() => parseAll(fields, texts, config.maxInputMillion), [fields, texts, config.maxInputMillion]);
  const values = useMemo(() => validValues(fields, parsed), [fields, parsed]);
  const total = useMemo(() => totalOf(fields, parsed), [fields, parsed]);
  const outdated = isOutdated(fields, values, lastSuccess?.inputs ?? null);
  const inputsAreBase = values !== null && isBaseCase(fields, values);

  function setText(id: string, text: string) {
    setTexts((t) => ({ ...t, [id]: text }));
    setServerFieldErrors((e) => {
      if (!(id in e)) return e;
      const rest = { ...e };
      delete rest[id];
      return rest;
    });
    setResetNotice(false);
  }

  function reset() {
    setTexts(defaultTexts(fields));
    setServerFieldErrors({});
    setResetNotice(true);
  }

  /** Runs the calculation (generated model or Excel); resolves true only when new results were stored. */
  async function run(): Promise<boolean> {
    if (!values || status === 'loading') return false;
    const sent = { ...values };
    setStatus('loading');
    setError(null);
    try {
      const response = await calculate(sent);
      setLastSuccess({ inputs: sent, response });
      setStatus('success');
      setResetNotice(false);
      return true;
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(String(e));
      setError(err.message);
      setServerFieldErrors(err.fields);
      setStatus('error');
      return false;
    }
  }

  return {
    fields, texts, parsed, values, total, status, error, serverFieldErrors,
    lastSuccess, outdated, inputsAreBase, resetNotice, setText, reset, run,
  };
}

export type Scenario = ReturnType<typeof useScenario>;
