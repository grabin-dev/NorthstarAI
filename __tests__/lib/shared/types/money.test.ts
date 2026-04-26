import { describe, expect, it } from 'vitest'
import { addMoney, formatMoney, MoneyMinorSchema, moneyMinor } from '@/lib/shared/types/money'

describe('MoneyMinor', () => {
	it('creates from minor units', () => {
		const m = moneyMinor(123456n, 'ILS')
		expect(m.amountMinor).toBe(123456n)
		expect(m.currency).toBe('ILS')
	})

	it('formats ILS correctly', () => {
		const m = moneyMinor(123456n, 'ILS')
		expect(formatMoney(m, 'he-IL')).toBe('₪1,234.56')
	})

	it('formats USD correctly', () => {
		const m = moneyMinor(99900n, 'USD')
		expect(formatMoney(m, 'en')).toBe('$999.00')
	})

	it('adds two amounts of same currency', () => {
		const a = moneyMinor(10000n, 'EUR')
		const b = moneyMinor(5000n, 'EUR')
		const result = addMoney(a, b)
		expect(result.amountMinor).toBe(15000n)
		expect(result.currency).toBe('EUR')
	})

	it('throws on adding different currencies', () => {
		const a = moneyMinor(10000n, 'USD')
		const b = moneyMinor(5000n, 'EUR')
		expect(() => addMoney(a, b)).toThrow('Currency mismatch')
	})

	it('validates via zod schema with coercion from string', () => {
		const result = MoneyMinorSchema.parse({
			amountMinor: '123456',
			currency: 'ILS',
		})
		expect(result.amountMinor).toBe(123456n)
		expect(result.currency).toBe('ILS')
	})
})
