// Shapes returned by the Python backend (backend/server.py).

/** One hub budget input (id = hub id). */
export interface InputField {
  id: string;
  group: string;
  label: string;
  default: number; // million THB
}

/** A fixed share of a hub budget that goes to one SAM sector (model/mapping.json). */
export interface Allocation {
  hub: string;
  sector: number;
  ratio: number;
  sectorName: string;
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
  allocations: Allocation[];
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
