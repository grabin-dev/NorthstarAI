import type { z } from 'zod'
import type { ClassifierHint, DisplayName } from '../extractors/types'

export type Jurisdiction = 'IL' | 'US' | 'UK' | 'CA'

export type FinancialEventInput = {
	category: string
	kind: string
	eventDate: string
	taxYear?: number | undefined
	amountMinor: bigint
	currency: string
	counterparty?: string | undefined
	data?: Record<string, unknown> | undefined
	labelKey?: string | undefined
}

export type ExtractionMeta = {
	userId: string
	documentId: string
	extractionVersionId: string
	jurisdiction: Jurisdiction
}

export type FormTypeDefinition = {
	key: string
	jurisdiction: Jurisdiction
	displayName: DisplayName
	classifierHints: ClassifierHint[]
	outputSchema: z.ZodType
	instructions: string
	toEvents: (extracted: unknown, meta: ExtractionMeta) => FinancialEventInput[]
}
