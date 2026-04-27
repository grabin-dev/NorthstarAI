import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FormTypeDefinition } from '../../types'
import { TrusteeStatementSchema } from './schema'

const instructions = readFileSync(
	join(process.cwd(), 'lib/contexts/ingestion/form-types/IL/trustee-statement/instructions.md'),
	'utf-8',
)

export const trusteeStatementDefinition: FormTypeDefinition = {
	key: 'trustee_statement',
	jurisdiction: 'IL',
	displayName: { he: 'דוח נאמן — סעיף 102', en: 'Trustee Statement — Section 102' },
	classifierHints: [
		{
			textKeywords: ['נאמן', 'trustee', '102', 'אלטשולר', 'IBI'],
			filenamePattern: /trustee|נאמן/i,
		},
	],
	outputSchema: TrusteeStatementSchema,
	instructions,
	toEvents(extracted, _meta) {
		const data = TrusteeStatementSchema.parse(extracted)
		return data.grants.map((g) => ({
			category: 'equity',
			kind: 'trustee_grant_snapshot',
			eventDate: `${data.taxYear}-12-31`,
			taxYear: data.taxYear,
			amountMinor: g.sharesVested,
			currency: 'ILS',
			counterparty: data.trusteeName,
			labelKey: `equity.trustee_grant.${g.grantId}`,
			data: {
				grantId: g.grantId,
				grantDate: g.grantDate,
				instrument: g.instrument,
				sharesGranted: g.sharesGranted.toString(),
				sharesVested: g.sharesVested.toString(),
				taxTrack: g.taxTrack,
				...(g.lockupEndDate ? { lockupEndDate: g.lockupEndDate } : {}),
				employerName: data.employerName,
			},
		}))
	},
}
