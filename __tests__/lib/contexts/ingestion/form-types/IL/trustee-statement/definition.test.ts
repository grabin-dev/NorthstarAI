import { describe, expect, it } from 'vitest'
import { trusteeStatementDefinition } from '@/lib/contexts/ingestion/form-types/IL/trustee-statement/definition'

describe('trustee-statement definition', () => {
	it('has correct metadata', () => {
		expect(trusteeStatementDefinition.key).toBe('trustee_statement')
		expect(trusteeStatementDefinition.jurisdiction).toBe('IL')
		expect(trusteeStatementDefinition.displayName.he).toContain('נאמן')
	})

	it('toEvents produces one trustee_grant_snapshot event per grant', () => {
		const extracted = {
			taxYear: 2025,
			trusteeName: 'Altshuler Shaham',
			employerName: 'NVIDIA',
			grants: [
				{
					grantId: 'G-2022-001',
					grantDate: '2022-03-15',
					instrument: 'RSU',
					sharesGranted: 400n,
					sharesVested: 300n,
					taxTrack: '102_cg' as const,
					lockupEndDate: '2024-03-15',
				},
				{
					grantId: 'G-2023-002',
					grantDate: '2023-06-01',
					instrument: 'RSU',
					sharesGranted: 200n,
					sharesVested: 50n,
					taxTrack: '102_cg' as const,
					lockupEndDate: '2025-06-01',
				},
			],
		}

		const meta = {
			userId: 'u-1',
			documentId: 'd-1',
			extractionVersionId: 'v-1',
			jurisdiction: 'IL' as const,
		}

		const events = trusteeStatementDefinition.toEvents(extracted, meta)

		expect(events).toHaveLength(2)

		const first = events[0]!
		expect(first.category).toBe('equity')
		expect(first.kind).toBe('trustee_grant_snapshot')
		expect(first.eventDate).toBe('2025-12-31')
		expect(first.taxYear).toBe(2025)
		expect(first.amountMinor).toBe(300n)
		expect(first.currency).toBe('ILS')
		expect(first.counterparty).toBe('Altshuler Shaham')
		expect(first.data).toMatchObject({
			grantId: 'G-2022-001',
			grantDate: '2022-03-15',
			instrument: 'RSU',
			sharesGranted: '400',
			sharesVested: '300',
			taxTrack: '102_cg',
			lockupEndDate: '2024-03-15',
			employerName: 'NVIDIA',
		})

		const second = events[1]!
		expect(second.amountMinor).toBe(50n)
		expect(second.data).toMatchObject({
			grantId: 'G-2023-002',
			sharesVested: '50',
		})
	})

	it('handles grants without optional lockupEndDate', () => {
		const extracted = {
			taxYear: 2025,
			trusteeName: 'IBI',
			employerName: 'NVIDIA',
			grants: [
				{
					grantId: 'G-001',
					grantDate: '2023-01-01',
					instrument: 'RSU',
					sharesGranted: 100n,
					sharesVested: 25n,
					taxTrack: '102_ordinary' as const,
				},
			],
		}

		const events = trusteeStatementDefinition.toEvents(extracted, {
			userId: 'u',
			documentId: 'd',
			extractionVersionId: 'v',
			jurisdiction: 'IL',
		})

		expect(events).toHaveLength(1)
		const event = events[0]!
		expect(event.data).not.toHaveProperty('lockupEndDate')
		expect(event.data).toMatchObject({ taxTrack: '102_ordinary' })
	})

	it('returns empty array for empty grants', () => {
		const extracted = {
			taxYear: 2025,
			trusteeName: 'IBI',
			employerName: 'NVIDIA',
			grants: [],
		}

		const events = trusteeStatementDefinition.toEvents(extracted, {
			userId: 'u',
			documentId: 'd',
			extractionVersionId: 'v',
			jurisdiction: 'IL',
		})

		expect(events).toHaveLength(0)
	})

	it('supports 3i tax track', () => {
		const extracted = {
			taxYear: 2025,
			trusteeName: 'Altshuler Shaham',
			employerName: 'NVIDIA',
			grants: [
				{
					grantId: 'G-3I-001',
					grantDate: '2020-01-01',
					instrument: 'Stock Option',
					sharesGranted: 500n,
					sharesVested: 500n,
					taxTrack: '3i' as const,
				},
			],
		}

		const events = trusteeStatementDefinition.toEvents(extracted, {
			userId: 'u',
			documentId: 'd',
			extractionVersionId: 'v',
			jurisdiction: 'IL',
		})

		expect(events).toHaveLength(1)
		expect(events[0]!.data).toMatchObject({ taxTrack: '3i' })
	})
})
