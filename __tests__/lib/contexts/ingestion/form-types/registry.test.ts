import { beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
	clearFormTypes,
	getAllClassifierHints,
	getAllFormTypes,
	getFormType,
	registerFormType,
} from '@/lib/contexts/ingestion/form-types/registry'
import type { FormTypeDefinition } from '@/lib/contexts/ingestion/form-types/types'

const fakeDef: FormTypeDefinition = {
	key: 'test_form',
	jurisdiction: 'IL',
	displayName: { he: 'טופס בדיקה', en: 'Test Form' },
	classifierHints: [{ textKeywords: ['test'] }],
	outputSchema: z.object({ value: z.number() }),
	instructions: 'Extract value.',
	toEvents: () => [
		{
			category: 'income',
			kind: 'salary',
			eventDate: '2025-12-31',
			amountMinor: 100n,
			currency: 'ILS',
		},
	],
}

describe('form type registry', () => {
	beforeEach(() => clearFormTypes())

	it('registers and retrieves a form type', () => {
		registerFormType(fakeDef)
		expect(getFormType('test_form')).toBe(fakeDef)
	})

	it('returns undefined for unknown key', () => {
		expect(getFormType('nonexistent')).toBeUndefined()
	})

	it('returns all registered form types', () => {
		registerFormType(fakeDef)
		expect(getAllFormTypes()).toHaveLength(1)
	})

	it('returns classifier hints for all form types', () => {
		registerFormType(fakeDef)
		const hints = getAllClassifierHints()
		expect(hints).toHaveLength(1)
		expect(hints[0]!.key).toBe('test_form')
		expect(hints[0]!.hints[0]!.textKeywords).toContain('test')
	})
})
