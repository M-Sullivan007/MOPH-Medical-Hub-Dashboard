// Shapes returned by the Python backend (backend/server.py).

export interface InputField {
  id: string;
  group: string;
  label: string;
  workbookLabel: string;
  sheet: string;
  cell: string;
  sector: number;
  sectorName: string;
  default: number; // million THB
}

export interface OutputDefinition {
  sheet: string;
  cell: string;
  label: string;
  workbookHeader: string;
  workbookUnit: string;
  definition: string;
}

export interface DashboardConfig {
  groups: { id: string; code: string; label: string }[];
  inputs: InputField[];
  inputUnit: string;
  workbookInputUnit: string;
  maxInputMillion: number;
  outputs: { gdpChange: OutputDefinition; totalImpact: OutputDefinition };
  workbook: string;
}

export interface CalculationResponse {
  results: {
    gdpChange: { cell: string; value: number; unit: 'fraction' };
    totalImpact: { cell: string; value: number; unit: 'baht' };
  };
  inputsMillion: Record<string, number>;
  calculatedAt: string;
  engine: string;
  workbook: string;
  workbookSha256: string;
}

/** Input values in million THB, keyed by field id. */
export type InputValues = Record<string, number>;
