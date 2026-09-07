CREATE TABLE `loan_estimates` (
	`id` text PRIMARY KEY NOT NULL,
	`customer_name` text NOT NULL,
	`notes` text NOT NULL,
	`industry` text NOT NULL,
	`property_units` integer NOT NULL,
	`vehicle_units` integer NOT NULL,
	`receivables_units` integer NOT NULL,
	`inventory_units` integer NOT NULL,
	`liabilities_units` integer NOT NULL,
	`sales_revenue_units` integer NOT NULL,
	`total_assets_units` integer NOT NULL,
	`revenue_cap_units` integer NOT NULL,
	`income_debt_cap_units` integer NOT NULL,
	`asset_debt_cap_units` integer NOT NULL,
	`final_limit_units` integer NOT NULL,
	`limiting_methods` text NOT NULL,
	`policy_version` text NOT NULL,
	`created_by_id` text NOT NULL,
	`created_by_email` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_loan_estimates_created_at` ON `loan_estimates` (`created_at`);