import { sql } from 'drizzle-orm'
import {
	bigint,
	date,
	index,
	jsonb,
	numeric,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from 'drizzle-orm/pg-core'
import { users } from '@/lib/contexts/identity/db/schema'

export const accounts = pgTable('accounts', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id),
	institution: text('institution').notNull(),
	kind: text('kind').notNull(),
	displayName: text('display_name').notNull(),
	accountNumberMasked: text('account_number_masked'),
	currency: text('currency').notNull().default('ILS'),
	ownershipShare: numeric('ownership_share').notNull().default('1.0'),
})

export const incomeEvents = pgTable(
	'income_events',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id),
		eventDate: date('event_date').notNull(),
		kind: text('kind').notNull(),
		amountMinor: bigint('amount_minor', { mode: 'bigint' }).notNull(),
		currency: text('currency').notNull().default('ILS'),
		employer: text('employer'),
		sourceDocId: uuid('source_doc_id'),
		extractionVersionId: uuid('extraction_version_id'),
		sourceLabelHe: text('source_label_he'),
		supersededBy: uuid('superseded_by'),
	},
	(t) => [index('income_events_user_date_idx').on(t.userId, t.eventDate)],
)

export const taxEvents = pgTable(
	'tax_events',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id),
		eventDate: date('event_date').notNull(),
		kind: text('kind').notNull(),
		amountMinor: bigint('amount_minor', { mode: 'bigint' }).notNull(),
		currency: text('currency').notNull().default('ILS'),
		refIncomeEventId: uuid('ref_income_event_id'),
		sourceDocId: uuid('source_doc_id'),
		extractionVersionId: uuid('extraction_version_id'),
	},
	(t) => [index('tax_events_user_date_idx').on(t.userId, t.eventDate)],
)

export const cashPositions = pgTable('cash_positions', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id),
	asOfDate: date('as_of_date').notNull(),
	accountId: uuid('account_id')
		.notNull()
		.references(() => accounts.id),
	balanceMinor: bigint('balance_minor', { mode: 'bigint' }).notNull(),
	currency: text('currency').notNull(),
	sourceDocId: uuid('source_doc_id'),
	extractionVersionId: uuid('extraction_version_id'),
})

export const feesEvents = pgTable('fees_events', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id),
	eventDate: date('event_date').notNull(),
	accountId: uuid('account_id').references(() => accounts.id),
	amountMinor: bigint('amount_minor', { mode: 'bigint' }).notNull(),
	currency: text('currency').notNull().default('ILS'),
	feeKind: text('fee_kind').notNull(),
	rateIfPct: numeric('rate_if_pct'),
	sourceDocId: uuid('source_doc_id'),
	extractionVersionId: uuid('extraction_version_id'),
})

export const equityGrants = pgTable('equity_grants', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id),
	grantIdExternal: text('grant_id_external'),
	instrument: text('instrument').notNull(),
	grantedAt: date('granted_at').notNull(),
	sharesTotal: bigint('shares_total', { mode: 'bigint' }).notNull(),
	vestScheduleJson: jsonb('vest_schedule_json'),
	grantPriceUsdMinor: bigint('grant_price_usd_minor', { mode: 'bigint' }),
	taxTrack: text('tax_track').notNull(),
	trusteeReleaseDate: date('trustee_release_date'),
	sourceDocId: uuid('source_doc_id'),
	extractionVersionId: uuid('extraction_version_id'),
})

export const vestingEvents = pgTable('vesting_events', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id),
	grantId: uuid('grant_id')
		.notNull()
		.references(() => equityGrants.id),
	eventDate: date('event_date').notNull(),
	sharesVested: bigint('shares_vested', { mode: 'bigint' }).notNull(),
	fmvUsdMinorAtVest: bigint('fmv_usd_minor_at_vest', { mode: 'bigint' }).notNull(),
	fxIlsAtVest: numeric('fx_ils_at_vest').notNull(),
	sourceDocId: uuid('source_doc_id'),
	extractionVersionId: uuid('extraction_version_id'),
})

export const equityTransactions = pgTable('equity_transactions', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id),
	grantId: uuid('grant_id')
		.notNull()
		.references(() => equityGrants.id),
	kind: text('kind').notNull(),
	eventDate: date('event_date').notNull(),
	shares: bigint('shares', { mode: 'bigint' }),
	priceUsdMinor: bigint('price_usd_minor', { mode: 'bigint' }),
	feesUsdMinor: bigint('fees_usd_minor', { mode: 'bigint' }).default(sql`0`),
	taxWithheldIlsMinor: bigint('tax_withheld_ils_minor', { mode: 'bigint' }).default(sql`0`),
	fromAccountId: uuid('from_account_id'),
	toAccountId: uuid('to_account_id'),
	sourceDocId: uuid('source_doc_id'),
	extractionVersionId: uuid('extraction_version_id'),
})

export const liabilities = pgTable('liabilities', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id),
	kind: text('kind').notNull(),
	lender: text('lender').notNull(),
	accountId: uuid('account_id'),
	principalMinorAtOrigination: bigint('principal_minor_at_origination', {
		mode: 'bigint',
	}).notNull(),
	currentBalanceMinor: bigint('current_balance_minor', { mode: 'bigint' }).notNull(),
	asOfDate: date('as_of_date').notNull(),
	originationDate: date('origination_date').notNull(),
	maturityDate: date('maturity_date'),
	monthlyPaymentMinor: bigint('monthly_payment_minor', { mode: 'bigint' }).notNull(),
	aprPct: numeric('apr_pct').notNull(),
	linkedAssetId: uuid('linked_asset_id'),
	sourceDocId: uuid('source_doc_id'),
	extractionVersionId: uuid('extraction_version_id'),
})

export const assets = pgTable('assets', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id),
	kind: text('kind').notNull(),
	displayName: text('display_name').notNull(),
	purchaseDate: date('purchase_date'),
	purchaseAmountMinor: bigint('purchase_amount_minor', { mode: 'bigint' }),
	currency: text('currency').notNull().default('ILS'),
	currentValueMinor: bigint('current_value_minor', { mode: 'bigint' }),
	currentValueAsOf: date('current_value_as_of'),
	ownershipShare: numeric('ownership_share').notNull().default('1.0'),
	metadata: jsonb('metadata'),
	notesMd: text('notes_md'),
})

export const goals = pgTable('goals', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id),
	householdId: uuid('household_id'),
	kind: text('kind').notNull(),
	displayName: text('display_name').notNull(),
	targetAmountMinor: bigint('target_amount_minor', { mode: 'bigint' }),
	targetCurrency: text('target_currency').notNull().default('ILS'),
	targetDate: date('target_date'),
	status: text('status').notNull().default('active'),
	notesMd: text('notes_md'),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const marketPrices = pgTable(
	'market_prices',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		symbol: text('symbol').notNull(),
		asOf: timestamp('as_of', { withTimezone: true }).notNull(),
		priceMinor: bigint('price_minor', { mode: 'bigint' }).notNull(),
		currency: text('currency').notNull(),
		source: text('source').notNull(),
	},
	(t) => [uniqueIndex('market_prices_symbol_as_of_idx').on(t.symbol, t.asOf)],
)
