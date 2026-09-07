import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const loanEstimates = sqliteTable(
  'loan_estimates',
  {
    id: text('id').primaryKey(),
    customerName: text('customer_name').notNull(),
    notes: text('notes').notNull(),
    industry: text('industry').notNull(),
    propertyUnits: integer('property_units').notNull(),
    vehicleUnits: integer('vehicle_units').notNull(),
    receivablesUnits: integer('receivables_units').notNull(),
    inventoryUnits: integer('inventory_units').notNull(),
    liabilitiesUnits: integer('liabilities_units').notNull(),
    salesRevenueUnits: integer('sales_revenue_units').notNull(),
    totalAssetsUnits: integer('total_assets_units').notNull(),
    revenueCapUnits: integer('revenue_cap_units').notNull(),
    incomeDebtCapUnits: integer('income_debt_cap_units').notNull(),
    assetDebtCapUnits: integer('asset_debt_cap_units').notNull(),
    finalLimitUnits: integer('final_limit_units').notNull(),
    limitingMethods: text('limiting_methods').notNull(),
    policyVersion: text('policy_version').notNull(),
    createdById: text('created_by_id').notNull(),
    createdByEmail: text('created_by_email').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_loan_estimates_created_at').on(table.createdAt)],
);
