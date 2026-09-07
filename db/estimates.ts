import { env } from 'cloudflare:workers';
import type { Industry } from '@/lib/loan';

export type EstimateRecord = {
  id: string;
  customerName: string;
  notes: string;
  industry: Industry;
  propertyUnits: number;
  vehicleUnits: number;
  receivablesUnits: number;
  inventoryUnits: number;
  liabilitiesUnits: number;
  salesRevenueUnits: number;
  totalAssetsUnits: number;
  revenueCapUnits: number;
  incomeDebtCapUnits: number;
  assetDebtCapUnits: number;
  finalLimitUnits: number;
  limitingMethods: string[];
  policyVersion: string;
  createdById: string;
  createdByEmail: string;
  createdAt: string;
};

type EstimateDbRow = Omit<EstimateRecord, 'limitingMethods'> & { limitingMethods: string };

function db(): D1Database {
  if (!env.DB) throw new Error('Database is unavailable');
  return env.DB;
}

function deserialize(row: EstimateDbRow): EstimateRecord {
  return { ...row, limitingMethods: JSON.parse(row.limitingMethods) as string[] };
}

export async function insertEstimate(record: EstimateRecord): Promise<void> {
  await db()
    .prepare(
      `INSERT INTO loan_estimates (
        id, customer_name, notes, industry, property_units, vehicle_units,
        receivables_units, inventory_units, liabilities_units, sales_revenue_units,
        total_assets_units, revenue_cap_units, income_debt_cap_units,
        asset_debt_cap_units, final_limit_units, limiting_methods, policy_version,
        created_by_id, created_by_email, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      record.id,
      record.customerName,
      record.notes,
      record.industry,
      record.propertyUnits,
      record.vehicleUnits,
      record.receivablesUnits,
      record.inventoryUnits,
      record.liabilitiesUnits,
      record.salesRevenueUnits,
      record.totalAssetsUnits,
      record.revenueCapUnits,
      record.incomeDebtCapUnits,
      record.assetDebtCapUnits,
      record.finalLimitUnits,
      JSON.stringify(record.limitingMethods),
      record.policyVersion,
      record.createdById,
      record.createdByEmail,
      record.createdAt,
    )
    .run();
}

const SELECT_COLUMNS = `
  id, customer_name AS customerName, notes, industry,
  property_units AS propertyUnits, vehicle_units AS vehicleUnits,
  receivables_units AS receivablesUnits, inventory_units AS inventoryUnits,
  liabilities_units AS liabilitiesUnits, sales_revenue_units AS salesRevenueUnits,
  total_assets_units AS totalAssetsUnits, revenue_cap_units AS revenueCapUnits,
  income_debt_cap_units AS incomeDebtCapUnits, asset_debt_cap_units AS assetDebtCapUnits,
  final_limit_units AS finalLimitUnits, limiting_methods AS limitingMethods,
  policy_version AS policyVersion, created_by_id AS createdById,
  created_by_email AS createdByEmail, created_at AS createdAt`;

export async function listEstimates(
  limit: number,
  cursor?: string,
): Promise<{ items: EstimateRecord[]; nextCursor: string | null }> {
  const separator = cursor?.lastIndexOf('|') ?? -1;
  const cursorDate = separator > 0 ? cursor!.slice(0, separator) : null;
  const cursorId = separator > 0 ? cursor!.slice(separator + 1) : null;
  const pageSize = Math.min(Math.max(Math.trunc(limit), 1), 50);
  const statement = cursorDate && cursorId
    ? db().prepare(
        `SELECT ${SELECT_COLUMNS} FROM loan_estimates
         WHERE created_at < ? OR (created_at = ? AND id < ?)
         ORDER BY created_at DESC, id DESC LIMIT ?`,
      ).bind(cursorDate, cursorDate, cursorId, pageSize + 1)
    : db().prepare(
        `SELECT ${SELECT_COLUMNS} FROM loan_estimates
         ORDER BY created_at DESC, id DESC LIMIT ?`,
      ).bind(pageSize + 1);
  const result = await statement.all<EstimateDbRow>();
  const rows = result.results ?? [];
  const hasMore = rows.length > pageSize;
  const items = rows.slice(0, pageSize).map(deserialize);
  const last = items.at(-1);
  return { items, nextCursor: hasMore && last ? `${last.createdAt}|${last.id}` : null };
}
