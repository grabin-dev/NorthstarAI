import { z } from 'zod'

// ---------- Onboarding Profile ----------

export const EquityBrokerSchema = z.enum(['schwab', 'etrade', 'fidelity', 'other'])
export type EquityBroker = z.infer<typeof EquityBrokerSchema>

export const OnboardingProfileSchema = z.object({
	hasEmployer: z.boolean(),
	employerName: z.string().optional(),
	hasEquity: z.boolean(),
	equityBroker: EquityBrokerSchema.optional(),
	has102Trustee: z.boolean(),
	trusteeName: z.string().optional(),
	hasPension: z.boolean(),
	hasMortgage: z.boolean(),
	hasRentalIncome: z.boolean(),
	hasFreelanceIncome: z.boolean(),
	jurisdiction: z.enum(['IL', 'US']),
	completedAt: z.string().optional(),
})

export type OnboardingProfile = z.infer<typeof OnboardingProfileSchema>

// ---------- Questionnaire Steps ----------

export type OnboardingStep = {
	id: string
	question: Record<string, string> // { he: '...', en: '...' }
	type: 'boolean' | 'text' | 'select'
	options?: Array<{ value: string; label: Record<string, string> }>
	dependsOn?: { field: string; value: unknown } // only show if previous answer matches
}

// ---------- Document Requirements ----------

export type DocumentPriority = 'required' | 'recommended' | 'optional'

export type DocumentRequirement = {
	formKey: string
	displayName: Record<string, string>
	priority: DocumentPriority
	howToGet: Record<string, string> // { he: '...', en: '...' }
	websiteUrl?: string
	typicalAvailability?: string // 'February each year', 'Monthly'
	annualDeadline?: string // '04-30' for April 30
}

// ---------- Progress ----------

export type DocumentProgressItem = {
	formKey: string
	status: 'done' | 'pending' | 'overdue'
	requirement: DocumentRequirement
}

export type ProgressResult = {
	total: number
	completed: number
	percentage: number
	items: DocumentProgressItem[]
}
