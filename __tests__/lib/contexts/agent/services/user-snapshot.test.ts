import { describe, expect, it, vi } from 'vitest'
import { buildUserSnapshot, formatCompact } from '@/lib/contexts/agent/services/user-snapshot'
import type { IFinancialEventRepository } from '@/lib/contexts/finance/repositories/financial-event.repository'
import type { IDocumentRepository } from '@/lib/contexts/ingestion/repositories/document.repository'
import type { FinancialEvent } from '@/lib/contexts/finance/domain/types'
import type { Document } from '@/lib/contexts/ingestion/domain/types'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeDoc(overrides: Partial<Document> = {}): Document {
	return {
		id: 'doc-1',
		userId: 'u-1',
		sha256: 'abc',
		blobUrl: 'https://blob/1',
		thumbnailBlobUrl: null,
		mime: 'application/pdf',
		originalFilename: 'form106.pdf',
		userFilename: null,
		uploadedAt: new Date('2025-03-01'),
		ingestedVia: 'web',
		detectedDocType: 'form_106',
		detectedYear: 2025,
		deletedAt: null,
		...overrides,
	}
}

function makeEvent(overrides: Partial<FinancialEvent> = {}): FinancialEvent {
	return {
		id: 'ev-1',
		userId: 'u-1',
		documentId: 'doc-1',
		extractionVersionId: null,
		jurisdiction: 'IL',
		category: 'income',
		kind: 'salary',
		eventDate: '2025-12-31',
		taxYear: 2025,
		amountMinor: 42130000n,
		currency: 'ILS',
		counterparty: 'NVIDIA',
		data: {},
		schemaKey: 'form_106',
		schemaVersion: 1,
		labelKey: null,
		createdAt: new Date(),
		updatedAt: new Date(),
		...overrides,
	}
}

function mockDocRepo(docs: Document[]): IDocumentRepository {
	return {
		findByUserId: vi.fn().mockResolvedValue(docs),
		findById: vi.fn().mockResolvedValue(null),
		findBySha256: vi.fn().mockResolvedValue(null),
		create: vi.fn(),
		updateClassification: vi.fn(),
	}
}

function mockEventRepo(events: FinancialEvent[]): IFinancialEventRepository {
	return {
		findByUser: vi.fn().mockResolvedValue(events),
		findByDocumentId: vi.fn().mockResolvedValue([]),
		create: vi.fn(),
		createMany: vi.fn(),
	}
}

// ---------------------------------------------------------------------------
// formatCompact
// ---------------------------------------------------------------------------

describe('formatCompact', () => {
	it('formats ILS with shekel symbol', () => {
		expect(formatCompact(42130000n, 'ILS')).toBe('\u20AA421,300')
	})

	it('formats USD with dollar symbol', () => {
		expect(formatCompact(1500000n, 'USD')).toBe('$15,000')
	})

	it('formats EUR with euro symbol', () => {
		expect(formatCompact(250000n, 'EUR')).toBe('\u20AC2,500')
	})

	it('formats zero', () => {
		expect(formatCompact(0n, 'ILS')).toBe('\u20AA0')
	})

	it('formats small amounts with decimals', () => {
		expect(formatCompact(50n, 'USD')).toBe('$0.50')
	})

	it('formats large amounts without decimals', () => {
		expect(formatCompact(100000000n, 'ILS')).toBe('\u20AA1,000,000')
	})

	it('uses currency code for unknown currency', () => {
		expect(formatCompact(10000n, 'CHF')).toBe('CHF100.00')
	})

	it('uses currency code for unknown currency with large amount', () => {
		expect(formatCompact(1000000n, 'CHF')).toBe('CHF10,000')
	})
})

// ---------------------------------------------------------------------------
// buildUserSnapshot
// ---------------------------------------------------------------------------

describe('buildUserSnapshot', () => {
	it('returns empty-state message when no data exists', async () => {
		const result = await buildUserSnapshot({
			userId: 'u-1',
			financialEventRepo: mockEventRepo([]),
			docRepo: mockDocRepo([]),
		})

		expect(result).toBe(
			'No financial data yet. Ask the user to upload their Form 106 or other documents.',
		)
	})

	it('shows documents only when events are empty', async () => {
		const docs = [
			makeDoc({ detectedDocType: 'form_106', detectedYear: 2025 }),
		]

		const result = await buildUserSnapshot({
			userId: 'u-1',
			financialEventRepo: mockEventRepo([]),
			docRepo: mockDocRepo(docs),
		})

		expect(result).toContain('Documents: 1 uploaded')
		expect(result).toContain('form_106 2025')
		// Should mention missing forms
		expect(result).toMatch(/Missing for \d{4}/)
	})

	it('builds full snapshot with income and tax events', async () => {
		const docs = [
			makeDoc({ id: 'd1', detectedDocType: 'form_106', detectedYear: 2025 }),
			makeDoc({ id: 'd2', detectedDocType: 'schwab_holdings', detectedYear: 2025 }),
		]

		const events = [
			makeEvent({
				id: 'e1',
				category: 'income',
				kind: 'salary',
				amountMinor: 42130000n,
				currency: 'ILS',
				counterparty: 'NVIDIA',
				taxYear: 2025,
			}),
			makeEvent({
				id: 'e2',
				category: 'income',
				kind: 'bonus',
				amountMinor: 5000000n,
				currency: 'ILS',
				counterparty: 'NVIDIA',
				taxYear: 2025,
			}),
			makeEvent({
				id: 'e3',
				category: 'tax',
				kind: 'payroll_withholding',
				amountMinor: 8942000n,
				currency: 'ILS',
				taxYear: 2025,
			}),
			makeEvent({
				id: 'e4',
				category: 'tax',
				kind: 'national_insurance',
				amountMinor: 1200000n,
				currency: 'ILS',
				taxYear: 2025,
			}),
		]

		const result = await buildUserSnapshot({
			userId: 'u-1',
			financialEventRepo: mockEventRepo(events),
			docRepo: mockDocRepo(docs),
		})

		expect(result).toContain('Documents: 2 uploaded')
		expect(result).toContain('Income 2025:')
		expect(result).toContain('\u20AA421,300 salary (NVIDIA)')
		expect(result).toContain('\u20AA50,000 bonus')
		expect(result).toContain('Tax 2025:')
		expect(result).toContain('\u20AA89,420 payroll withholding')
		expect(result).toContain('\u20AA12,000 national insurance')
	})

	it('groups events across multiple years', async () => {
		const events = [
			makeEvent({
				id: 'e1',
				category: 'income',
				kind: 'salary',
				amountMinor: 40000000n,
				currency: 'ILS',
				taxYear: 2025,
			}),
			makeEvent({
				id: 'e2',
				category: 'income',
				kind: 'salary',
				amountMinor: 35000000n,
				currency: 'ILS',
				taxYear: 2024,
			}),
		]

		const result = await buildUserSnapshot({
			userId: 'u-1',
			financialEventRepo: mockEventRepo(events),
			docRepo: mockDocRepo([makeDoc()]),
		})

		expect(result).toContain('Income 2025:')
		expect(result).toContain('Income 2024:')
	})

	it('limits to 3 most recent years and mentions older data', async () => {
		const events = [
			makeEvent({ id: 'e1', taxYear: 2025, amountMinor: 100n }),
			makeEvent({ id: 'e2', taxYear: 2024, amountMinor: 100n }),
			makeEvent({ id: 'e3', taxYear: 2023, amountMinor: 100n }),
			makeEvent({ id: 'e4', taxYear: 2022, amountMinor: 100n }),
		]

		const result = await buildUserSnapshot({
			userId: 'u-1',
			financialEventRepo: mockEventRepo(events),
			docRepo: mockDocRepo([makeDoc()]),
		})

		expect(result).toContain('Income 2025:')
		expect(result).toContain('Income 2024:')
		expect(result).toContain('Income 2023:')
		expect(result).not.toContain('Income 2022:')
		expect(result).toContain('Older data available for: 2022')
	})

	it('sums multiple events of the same kind in a year', async () => {
		const events = [
			makeEvent({
				id: 'e1',
				category: 'income',
				kind: 'salary',
				amountMinor: 20000000n,
				currency: 'ILS',
				taxYear: 2025,
			}),
			makeEvent({
				id: 'e2',
				category: 'income',
				kind: 'salary',
				amountMinor: 20000000n,
				currency: 'ILS',
				taxYear: 2025,
			}),
		]

		const result = await buildUserSnapshot({
			userId: 'u-1',
			financialEventRepo: mockEventRepo(events),
			docRepo: mockDocRepo([makeDoc()]),
		})

		expect(result).toContain('\u20AA400,000 salary')
	})

	it('identifies missing forms for the target year', async () => {
		const currentYear = new Date().getFullYear()
		const targetYear = currentYear - 1

		const docs = [
			makeDoc({ detectedDocType: 'form_106', detectedYear: targetYear }),
		]

		const result = await buildUserSnapshot({
			userId: 'u-1',
			financialEventRepo: mockEventRepo([]),
			docRepo: mockDocRepo(docs),
			jurisdiction: 'IL',
		})

		expect(result).toContain(`Missing for ${targetYear}: schwab_holdings, trustee_statement`)
	})

	it('does not show missing line when all forms are present', async () => {
		const currentYear = new Date().getFullYear()
		const targetYear = currentYear - 1

		const docs = [
			makeDoc({ id: 'd1', detectedDocType: 'form_106', detectedYear: targetYear }),
			makeDoc({ id: 'd2', detectedDocType: 'schwab_holdings', detectedYear: targetYear }),
			makeDoc({ id: 'd3', detectedDocType: 'trustee_statement', detectedYear: targetYear }),
		]

		const result = await buildUserSnapshot({
			userId: 'u-1',
			financialEventRepo: mockEventRepo([]),
			docRepo: mockDocRepo(docs),
		})

		expect(result).not.toContain('Missing for')
	})

	it('deduplicates document types in summary', async () => {
		const docs = [
			makeDoc({ id: 'd1', detectedDocType: 'form_106', detectedYear: 2025 }),
			makeDoc({ id: 'd2', detectedDocType: 'form_106', detectedYear: 2025 }),
		]

		const result = await buildUserSnapshot({
			userId: 'u-1',
			financialEventRepo: mockEventRepo([]),
			docRepo: mockDocRepo(docs),
		})

		expect(result).toContain('Documents: 2 uploaded (form_106 2025)')
		// Should appear only once due to dedup
		const matches = result.match(/form_106 2025/g)
		expect(matches).toHaveLength(1)
	})

	it('calls repos exactly once each', async () => {
		const docRepo = mockDocRepo([])
		const eventRepo = mockEventRepo([])

		await buildUserSnapshot({
			userId: 'u-1',
			financialEventRepo: eventRepo,
			docRepo,
		})

		expect(docRepo.findByUserId).toHaveBeenCalledTimes(1)
		expect(eventRepo.findByUser).toHaveBeenCalledTimes(1)
	})

	it('handles events with no taxYear by using eventDate year', async () => {
		const events = [
			makeEvent({
				id: 'e1',
				category: 'income',
				kind: 'salary',
				amountMinor: 10000000n,
				currency: 'ILS',
				taxYear: null,
				eventDate: '2025-06-15',
			}),
		]

		const result = await buildUserSnapshot({
			userId: 'u-1',
			financialEventRepo: mockEventRepo(events),
			docRepo: mockDocRepo([makeDoc()]),
		})

		expect(result).toContain('Income 2025:')
		expect(result).toContain('\u20AA100,000 salary')
	})

	it('handles mixed currencies', async () => {
		const events = [
			makeEvent({
				id: 'e1',
				category: 'income',
				kind: 'salary',
				amountMinor: 40000000n,
				currency: 'ILS',
				taxYear: 2025,
			}),
			makeEvent({
				id: 'e2',
				category: 'income',
				kind: 'dividend',
				amountMinor: 500000n,
				currency: 'USD',
				taxYear: 2025,
			}),
		]

		const result = await buildUserSnapshot({
			userId: 'u-1',
			financialEventRepo: mockEventRepo(events),
			docRepo: mockDocRepo([makeDoc()]),
		})

		expect(result).toContain('\u20AA400,000 salary')
		expect(result).toContain('$5,000 dividend')
	})
})
