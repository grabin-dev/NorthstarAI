import { describe, expect, it } from 'vitest'
import { schwabHoldingsDefinition } from '@/lib/contexts/ingestion/form-types/IL/schwab-holdings/definition'

describe('schwab-holdings definition', () => {
	it('has correct metadata', () => {
		expect(schwabHoldingsDefinition.key).toBe('schwab_holdings')
		expect(schwabHoldingsDefinition.jurisdiction).toBe('IL')
		expect(schwabHoldingsDefinition.displayName.en).toContain('Schwab')
	})

	it('toEvents produces one holding_snapshot event per holding', () => {
		const extracted = {
			asOfDate: '2025-12-31',
			taxYear: 2025,
			accountNumber: 'XXXX-1234',
			broker: 'Charles Schwab',
			holdings: [
				{
					symbol: 'NVDA',
					shares: 150n,
					costBasisUsdMinor: 1523050n,
					marketValueUsdMinor: 8910000n,
					grantDate: '2022-03-15',
					vestDate: '2023-03-15',
					taxTrack: '102_cg' as const,
				},
				{
					symbol: 'NVDA',
					shares: 75n,
					costBasisUsdMinor: 980000n,
					marketValueUsdMinor: 4455000n,
					grantDate: '2023-06-01',
					vestDate: '2024-06-01',
					taxTrack: '102_ordinary' as const,
				},
			],
			totalMarketValueUsdMinor: 13365000n,
		}

		const meta = {
			userId: 'u-1',
			documentId: 'd-1',
			extractionVersionId: 'v-1',
			jurisdiction: 'IL' as const,
		}

		const events = schwabHoldingsDefinition.toEvents(extracted, meta)

		expect(events).toHaveLength(2)

		const first = events[0]!
		expect(first.category).toBe('equity')
		expect(first.kind).toBe('holding_snapshot')
		expect(first.eventDate).toBe('2025-12-31')
		expect(first.taxYear).toBe(2025)
		expect(first.amountMinor).toBe(8910000n)
		expect(first.currency).toBe('USD')
		expect(first.counterparty).toBe('Charles Schwab')
		expect(first.data).toMatchObject({
			symbol: 'NVDA',
			shares: '150',
			costBasisUsdMinor: '1523050',
			marketValueUsdMinor: '8910000',
			grantDate: '2022-03-15',
			vestDate: '2023-03-15',
			taxTrack: '102_cg',
			accountNumber: 'XXXX-1234',
		})

		const second = events[1]!
		expect(second.amountMinor).toBe(4455000n)
		expect(second.data).toMatchObject({
			symbol: 'NVDA',
			shares: '75',
			taxTrack: '102_ordinary',
		})
	})

	it('handles holdings without optional fields', () => {
		const extracted = {
			asOfDate: '2025-12-31',
			taxYear: 2025,
			accountNumber: 'ACC-999',
			broker: 'Charles Schwab',
			holdings: [
				{
					symbol: 'NVDA',
					shares: 100n,
					costBasisUsdMinor: 500000n,
					marketValueUsdMinor: 1200000n,
				},
			],
			totalMarketValueUsdMinor: 1200000n,
		}

		const events = schwabHoldingsDefinition.toEvents(extracted, {
			userId: 'u',
			documentId: 'd',
			extractionVersionId: 'v',
			jurisdiction: 'IL',
		})

		expect(events).toHaveLength(1)
		const event = events[0]!
		expect(event.data).not.toHaveProperty('grantDate')
		expect(event.data).not.toHaveProperty('vestDate')
		expect(event.data).not.toHaveProperty('taxTrack')
	})

	it('returns empty array for empty holdings', () => {
		const extracted = {
			asOfDate: '2025-12-31',
			taxYear: 2025,
			accountNumber: 'ACC-000',
			broker: 'Charles Schwab',
			holdings: [],
			totalMarketValueUsdMinor: 0n,
		}

		const events = schwabHoldingsDefinition.toEvents(extracted, {
			userId: 'u',
			documentId: 'd',
			extractionVersionId: 'v',
			jurisdiction: 'IL',
		})

		expect(events).toHaveLength(0)
	})
})
