export type Industry = 'manufacturing' | 'trade' | 'service';

export const POLICY_VERSION = '2026-09-v1';
export const MAX_LIMIT_UNITS = 300 * 100;

export const INDUSTRIES: Record<Industry, { label: string; revenueRate: number; incomeDebtRate: number }> = {
  manufacturing: { label: '制造业', revenueRate: 16, incomeDebtRate: 65 },
  trade: { label: '商贸业', revenueRate: 10, incomeDebtRate: 50 },
  service: { label: '服务业', revenueRate: 14, incomeDebtRate: 55 },
};

export type EstimateInputUnits = {
  industry: Industry;
  propertyUnits: number;
  vehicleUnits: number;
  receivablesUnits: number;
  inventoryUnits: number;
  liabilitiesUnits: number;
  salesRevenueUnits: number;
};

export type EstimateResult = {
  totalAssetsUnits: number;
  revenueCapUnits: number;
  incomeDebtCapUnits: number;
  assetDebtCapUnits: number;
  finalLimitWan: number;
  limitingMethods: string[];
};

export type EstimateRecord = EstimateInputUnits & EstimateResult & {
  id: string;
  customerName: string;
  notes: string;
  finalLimitUnits: number;
  policyVersion: string;
  createdById: string;
  createdByEmail: string;
  createdAt: string;
};

export function parseWan(value: string): number | null {
  const normalized = value.trim();
  if (!normalized) return 0;
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [integer, decimal = ''] = normalized.split('.');
  const units = Number(integer) * 100 + Number(decimal.padEnd(2, '0'));
  return Number.isSafeInteger(units) ? units : null;
}

export function formatUnits(units: number): string {
  return (units / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function calculateEstimate(input: EstimateInputUnits): EstimateResult {
  const policy = INDUSTRIES[input.industry];
  const totalAssetsUnits = input.propertyUnits + input.vehicleUnits + input.receivablesUnits + input.inventoryUnits;
  const revenueCapUnits = Math.max(0, Math.floor((input.salesRevenueUnits * policy.revenueRate) / 100));
  const incomeDebtCapUnits = Math.max(
    0,
    Math.floor((input.salesRevenueUnits * policy.incomeDebtRate) / 100) - input.liabilitiesUnits,
  );
  const assetDebtCapUnits = Math.max(
    0,
    Math.floor((totalAssetsUnits * 80) / 100) - input.liabilitiesUnits,
  );
  const rawMinimum = Math.min(revenueCapUnits, incomeDebtCapUnits, assetDebtCapUnits, MAX_LIMIT_UNITS);
  const limitingMethods = [
    ['销售收入法', revenueCapUnits],
    ['收入负债法', incomeDebtCapUnits],
    ['资产负债法', assetDebtCapUnits],
    ['300万上限', MAX_LIMIT_UNITS],
  ]
    .filter(([, value]) => value === rawMinimum)
    .map(([label]) => String(label));

  return {
    totalAssetsUnits,
    revenueCapUnits,
    incomeDebtCapUnits,
    assetDebtCapUnits,
    finalLimitWan: Math.floor(rawMinimum / 100),
    limitingMethods,
  };
}
