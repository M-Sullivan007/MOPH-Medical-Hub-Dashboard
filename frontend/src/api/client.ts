import type { CalculationResponse, DashboardConfig, InputValues } from '../types';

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

export async function fetchConfig(): Promise<DashboardConfig> {
  let res: Response;
  try {
    res = await fetch('/api/config');
  } catch {
    throw new ApiError('ไม่สามารถเชื่อมต่อระบบคำนวณได้ กรุณาเปิดระบบคำนวณด้วยคำสั่ง python3 backend/server.py');
  }
  if (!res.ok) throw new ApiError(`ระบบคำนวณขัดข้อง (รหัส ${res.status}) กรุณาตรวจสอบว่าระบบคำนวณเปิดอยู่`);
  return res.json();
}

export async function calculate(inputs: InputValues): Promise<CalculationResponse> {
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
