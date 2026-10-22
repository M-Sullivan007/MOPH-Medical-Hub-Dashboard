import { calculateWithModel, ModelInputError } from '../model/engine';
import { MODEL_COEFFICIENTS, MODEL_CONFIG } from '../model/config';
import type { CalculationResponse, DashboardConfig, InputValues } from '../types';

/**
 * Which calculation engine this build uses (fixed at build time):
 * - 'model' (default): the generated SAM coefficients, computed in the browser. No server needed.
 * - 'excel': the local Python server, which recalculates the real workbook in Excel for Mac
 *   (the reference engine). Build with VITE_ENGINE=excel (npm run dev:excel / build:excel).
 */
export const ENGINE: 'model' | 'excel' = import.meta.env.VITE_ENGINE === 'excel' ? 'excel' : 'model';

export class ApiError extends Error {
  constructor(message: string, public fields: Record<string, string> = {}) {
    super(message);
  }
}

async function readJson(res: Response): Promise<any> {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

async function fetchServerConfig(): Promise<DashboardConfig> {
  let res: Response;
  try {
    res = await fetch('/api/config');
  } catch {
    throw new ApiError('ไม่สามารถเชื่อมต่อระบบคำนวณได้ กรุณาเปิดระบบคำนวณด้วยคำสั่ง python3 backend/server.py');
  }
  if (!res.ok) throw new ApiError(`ระบบคำนวณขัดข้อง (รหัส ${res.status}) กรุณาตรวจสอบว่าระบบคำนวณเปิดอยู่`);
  return res.json();
}

async function calculateOnServer(inputs: InputValues): Promise<CalculationResponse> {
  let res: Response;
  try {
    res = await fetch('/api/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inputs }),
    });
  } catch {
    throw new ApiError('ไม่สามารถเชื่อมต่อระบบคำนวณได้ กรุณาตรวจสอบว่าระบบคำนวณยังเปิดอยู่');
  }
  const body = await readJson(res);
  if (!res.ok) throw new ApiError(body.error ?? `การคำนวณล้มเหลว (รหัส ${res.status})`, body.fields ?? {});
  return body as CalculationResponse;
}

async function calculateInBrowser(inputs: InputValues): Promise<CalculationResponse> {
  try {
    return calculateWithModel(MODEL_CONFIG, MODEL_COEFFICIENTS, inputs);
  } catch (e) {
    if (e instanceof ModelInputError) throw new ApiError(e.message, e.fields);
    throw e;
  }
}

export const fetchConfig: () => Promise<DashboardConfig> =
  ENGINE === 'model' ? async () => MODEL_CONFIG : fetchServerConfig;

export const calculate: (inputs: InputValues) => Promise<CalculationResponse> =
  ENGINE === 'model' ? calculateInBrowser : calculateOnServer;
