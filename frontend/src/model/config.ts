// Dashboard config built from model/mapping.json, the same file backend/config.py
// loads, so it matches GET /api/config field for field.
import mapping from '../../../model/mapping.json';
// Named imports keep the generator's check details and warnings out of the bundle.
import { sectors, source } from '../../../model/generated/sam-coefficients.json';
import type { DashboardConfig } from '../types';
import type { SamCoefficients } from './engine';

export const MODEL_COEFFICIENTS: SamCoefficients = { source, sectors };

export const MODEL_CONFIG: DashboardConfig = {
  groups: mapping.groups,
  inputs: mapping.inputs,
  allocations: mapping.allocations.map(({ hub, sector, ratio, sectorName }) => ({ hub, sector, ratio, sectorName })),
  inputUnit: 'ล้านบาท',
  workbookInputUnit: 'baht',
  maxInputMillion: mapping.maxInputMillion,
  outputs: {
    gdpChange: { ...mapping.outputs.gdpChange, sheet: mapping.outputSheet },
    totalImpact: { ...mapping.outputs.totalImpact, sheet: mapping.outputSheet },
  },
  workbook: source.workbookFile,
};
