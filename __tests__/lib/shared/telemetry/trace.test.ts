import { describe, expect, it } from 'vitest'
import { generateTraceId, isValidTraceId } from '@/lib/shared/telemetry/trace'

describe('trace', () => {
	it('generates a cuid2 trace ID', () => {
		const id = generateTraceId()
		expect(typeof id).toBe('string')
		expect(id.length).toBeGreaterThan(10)
	})

	it('generates unique IDs', () => {
		const ids = new Set(Array.from({ length: 100 }, () => generateTraceId()))
		expect(ids.size).toBe(100)
	})

	it('validates trace IDs', () => {
		const validId = generateTraceId()
		expect(isValidTraceId(validId)).toBe(true)
		expect(isValidTraceId('')).toBe(false)
		expect(isValidTraceId('x')).toBe(false)
	})
})
