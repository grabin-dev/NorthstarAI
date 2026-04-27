import type { DocumentRequirement } from './types'

export type ExpectedForm = {
	userId: string
	formKey: string
	dueBy: string // YYYY-MM-DD
	period: string // e.g. '2025'
}

/**
 * Given a user's document requirements, generate the `expected_forms` rows
 * that feed into the alerts system. Each required/recommended document with
 * an annual deadline becomes an expected form for the current tax year.
 */
export function generateExpectedForms(
	userId: string,
	requirements: DocumentRequirement[],
): ExpectedForm[] {
	const currentYear = new Date().getFullYear()
	// Tax documents are typically for the previous tax year
	const taxYear = currentYear - 1
	const period = String(taxYear)

	return requirements
		.filter((req) => req.annualDeadline && (req.priority === 'required' || req.priority === 'recommended'))
		.map((req) => ({
			userId,
			formKey: req.formKey,
			dueBy: `${currentYear}-${req.annualDeadline}`,
			period,
		}))
}
