import type { DocumentRequirement, ProgressResult } from './types'

/**
 * Given a list of requirements and the set of form keys the user has already
 * uploaded, compute progress toward completing the document checklist.
 *
 * A form is "overdue" if it has an annual deadline and today is past that date.
 */
export function computeProgress(
	requirements: DocumentRequirement[],
	uploadedFormKeys: string[],
): ProgressResult {
	const uploadedSet = new Set(uploadedFormKeys)
	const today = new Date()
	const mmdd = `${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

	const items = requirements.map((req) => {
		if (uploadedSet.has(req.formKey)) {
			return { formKey: req.formKey, status: 'done' as const, requirement: req }
		}

		// Check if overdue (past annual deadline in the current year)
		if (req.annualDeadline && mmdd > req.annualDeadline) {
			return { formKey: req.formKey, status: 'overdue' as const, requirement: req }
		}

		return { formKey: req.formKey, status: 'pending' as const, requirement: req }
	})

	const completed = items.filter((i) => i.status === 'done').length
	const total = items.length
	const percentage = total > 0 ? Math.round((completed / total) * 100) : 100

	return { total, completed, percentage, items }
}
