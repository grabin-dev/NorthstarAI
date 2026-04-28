/**
 * Seeds a realistic demo user with 2 years of Israeli financial data.
 * Run: pnpm tsx scripts/seed-demo.ts
 */

import { resolve } from 'node:path'
import { config } from 'dotenv'

config({ path: resolve(process.cwd(), '.env') })
config({ path: resolve(process.cwd(), '.env.local'), override: true })

import { eq, sql } from 'drizzle-orm'
import { equityGrants, financialEvents, vestingEvents } from '@/lib/contexts/finance/db/schema'
import { users } from '@/lib/contexts/identity/db/schema'
import { documentChunks, documents, extractionBacklog } from '@/lib/contexts/ingestion/db/schema'
import { getDrizzle } from '@/lib/shared/db/client'

const BYPASS_CLERK_USER_ID = 'user_dev_bypass_smoke'

async function main() {
	const databaseUrl = process.env.DATABASE_URL
	if (!databaseUrl) throw new Error('DATABASE_URL is required')
	const db = getDrizzle(databaseUrl)

	let [user] = await db.select().from(users).where(eq(users.clerkUserId, BYPASS_CLERK_USER_ID))
	if (!user) {
		console.log('Bypass user not found — creating it now')
		const [created] = await db
			.insert(users)
			.values({
				clerkUserId: BYPASS_CLERK_USER_ID,
				email: 'dev-bypass-smoke@example.com',
				locale: 'he-IL',
				jurisdiction: 'IL',
				role: 'user',
			})
			.returning()
		user = created
	}
	if (!user) throw new Error('Failed to create or find bypass user')
	const userId = user.id
	console.log(`Seeding data for user ${userId}`)

	console.log('Wiping prior demo data for this user…')
	await db.delete(financialEvents).where(eq(financialEvents.userId, userId))
	await db.delete(vestingEvents).where(eq(vestingEvents.userId, userId))
	await db.delete(equityGrants).where(eq(equityGrants.userId, userId))
	await db.delete(documentChunks).where(eq(documentChunks.userId, userId))
	await db.delete(extractionBacklog).where(eq(extractionBacklog.userId, userId))
	await db.execute(
		sql`DELETE FROM extraction_versions WHERE document_id IN (SELECT id FROM documents WHERE user_id = ${userId})`,
	)
	await db.delete(documents).where(eq(documents.userId, userId))

	const docs = await db
		.insert(documents)
		.values([
			{
				userId,
				sha256: 'seed_106_2025',
				blobUrl: 'minio://seed/form106_2025.pdf',
				mime: 'application/pdf',
				originalFilename: 'טופס_106_2025_NVIDIA.pdf',
				ingestedVia: 'web',
				detectedDocType: 'form_106',
				detectedYear: 2025,
			},
			{
				userId,
				sha256: 'seed_106_2024',
				blobUrl: 'minio://seed/form106_2024.pdf',
				mime: 'application/pdf',
				originalFilename: 'טופס_106_2024_NVIDIA.pdf',
				ingestedVia: 'web',
				detectedDocType: 'form_106',
				detectedYear: 2024,
			},
			{
				userId,
				sha256: 'seed_schwab_2025',
				blobUrl: 'minio://seed/schwab_2025.pdf',
				mime: 'application/pdf',
				originalFilename: 'Schwab_Year_End_2025.pdf',
				ingestedVia: 'telegram',
				detectedDocType: 'schwab_holdings',
				detectedYear: 2025,
			},
		])
		.returning()
	const [form1062025, form1062024, schwab2025] = docs
	if (!form1062025 || !form1062024 || !schwab2025) {
		throw new Error('Failed to create all seed documents')
	}

	await db.insert(financialEvents).values([
		{
			userId,
			documentId: form1062025.id,
			jurisdiction: 'IL',
			category: 'income',
			kind: 'salary',
			eventDate: '2025-12-31',
			taxYear: 2025,
			amountMinor: 42130000n,
			currency: 'ILS',
			counterparty: 'NVIDIA Israel',
			schemaKey: 'form_106',
			labelKey: 'income.gross_salary',
			data: {},
		},
		{
			userId,
			documentId: form1062025.id,
			jurisdiction: 'IL',
			category: 'income',
			kind: 'bonus',
			eventDate: '2025-12-31',
			taxYear: 2025,
			amountMinor: 5000000n,
			currency: 'ILS',
			counterparty: 'NVIDIA Israel',
			schemaKey: 'form_106',
			labelKey: 'income.bonuses',
			data: {},
		},
		{
			userId,
			documentId: form1062025.id,
			jurisdiction: 'IL',
			category: 'income',
			kind: 'rsu_vest_income',
			eventDate: '2025-12-31',
			taxYear: 2025,
			amountMinor: 15000000n,
			currency: 'ILS',
			counterparty: 'NVIDIA Israel',
			schemaKey: 'form_106',
			labelKey: 'income.equity_comp',
			data: {},
		},
		{
			userId,
			documentId: form1062025.id,
			jurisdiction: 'IL',
			category: 'tax',
			kind: 'payroll_withholding',
			eventDate: '2025-12-31',
			taxYear: 2025,
			amountMinor: 8942000n,
			currency: 'ILS',
			counterparty: 'NVIDIA Israel',
			schemaKey: 'form_106',
			labelKey: 'tax.income_tax_withheld',
			data: {},
		},
		{
			userId,
			documentId: form1062025.id,
			jurisdiction: 'IL',
			category: 'tax',
			kind: 'national_insurance',
			eventDate: '2025-12-31',
			taxYear: 2025,
			amountMinor: 1200000n,
			currency: 'ILS',
			counterparty: 'NVIDIA Israel',
			schemaKey: 'form_106',
			labelKey: 'tax.bituach_leumi',
			data: {},
		},
		{
			userId,
			documentId: form1062025.id,
			jurisdiction: 'IL',
			category: 'tax',
			kind: 'health_tax',
			eventDate: '2025-12-31',
			taxYear: 2025,
			amountMinor: 500000n,
			currency: 'ILS',
			counterparty: 'NVIDIA Israel',
			schemaKey: 'form_106',
			labelKey: 'tax.mas_briut',
			data: {},
		},
		{
			userId,
			documentId: schwab2025.id,
			jurisdiction: 'IL',
			category: 'equity',
			kind: 'holding_snapshot',
			eventDate: '2025-12-31',
			taxYear: 2025,
			amountMinor: 850000n,
			currency: 'USD',
			counterparty: 'Charles Schwab',
			schemaKey: 'schwab_holdings',
			labelKey: 'equity.holding',
			data: { symbol: 'NVDA', shares: '150', marketValueUsdMinor: '850000' },
		},
	])

	await db.insert(financialEvents).values([
		{
			userId,
			documentId: form1062024.id,
			jurisdiction: 'IL',
			category: 'income',
			kind: 'salary',
			eventDate: '2024-12-31',
			taxYear: 2024,
			amountMinor: 38500000n,
			currency: 'ILS',
			counterparty: 'NVIDIA Israel',
			schemaKey: 'form_106',
			labelKey: 'income.gross_salary',
			data: {},
		},
		{
			userId,
			documentId: form1062024.id,
			jurisdiction: 'IL',
			category: 'tax',
			kind: 'payroll_withholding',
			eventDate: '2024-12-31',
			taxYear: 2024,
			amountMinor: 7800000n,
			currency: 'ILS',
			counterparty: 'NVIDIA Israel',
			schemaKey: 'form_106',
			labelKey: 'tax.income_tax_withheld',
			data: {},
		},
	])

	// Shares are stored as fixed-point bigint × 10_000 per repository convention
	const SCALE = 10_000n
	const [grant] = await db
		.insert(equityGrants)
		.values([
			{
				userId,
				grantIdExternal: 'NVDA-RSU-2022-001',
				instrument: 'RSU',
				grantedAt: '2022-06-15',
				sharesTotal: 400n * SCALE,
				taxTrack: '102_cg',
				trusteeReleaseDate: '2027-06-15',
			},
		])
		.returning()
	if (!grant) throw new Error('Failed to create equity grant')

	await db.insert(vestingEvents).values([
		{
			userId,
			grantId: grant.id,
			eventDate: '2023-06-15',
			sharesVested: 100n * SCALE,
			fmvUsdMinorAtVest: 42500n,
			fxIlsAtVest: '3.65',
		},
		{
			userId,
			grantId: grant.id,
			eventDate: '2024-06-15',
			sharesVested: 100n * SCALE,
			fmvUsdMinorAtVest: 85000n,
			fxIlsAtVest: '3.72',
		},
		{
			userId,
			grantId: grant.id,
			eventDate: '2025-06-15',
			sharesVested: 100n * SCALE,
			fmvUsdMinorAtVest: 120000n,
			fxIlsAtVest: '3.58',
		},
	])

	console.log('Seeded: 3 docs, 9 financial events, 1 grant, 3 vests')
}

main()
	.then(() => process.exit(0))
	.catch((err) => {
		console.error(err)
		process.exit(1)
	})
