import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FormTypeDefinition } from '../../types'
import { Form106Schema } from './schema'

const instructions = readFileSync(
	join(process.cwd(), 'lib/contexts/ingestion/form-types/IL/form-106/instructions.md'),
	'utf-8',
)

export const form106Definition: FormTypeDefinition = {
	key: 'form_106',
	jurisdiction: 'IL',
	displayName: { he: 'טופס 106 — סיכום שנתי', en: 'Form 106 — Annual Income Summary' },
	classifierHints: [{ textKeywords: ['טופס 106', '106 טופס'], filenamePattern: /106/i }],
	outputSchema: Form106Schema,
	instructions,
	toEvents(extracted, _meta) {
		const data = Form106Schema.parse(extracted)
		const base = {
			eventDate: `${data.taxYear}-12-31`,
			taxYear: data.taxYear,
			currency: 'ILS',
			counterparty: data.employer.name,
		}
		return [
			{
				category: 'income',
				kind: 'salary',
				amountMinor: data.income.grossSalary,
				labelKey: 'income.gross_salary',
				...base,
			},
			{
				category: 'income',
				kind: 'bonus',
				amountMinor: data.income.bonuses,
				labelKey: 'income.bonuses',
				...base,
			},
			{
				category: 'income',
				kind: 'rsu_vest_income',
				amountMinor: data.income.equityComp102Ordinary + data.income.equityComp102Cg,
				labelKey: 'income.equity_comp',
				data: {
					equityComp102Ordinary: data.income.equityComp102Ordinary.toString(),
					equityComp102Cg: data.income.equityComp102Cg.toString(),
					equityComp3i: data.income.equityComp3i.toString(),
				},
				...base,
			},
			{
				category: 'income',
				kind: 'other',
				amountMinor: data.income.otherTaxable,
				labelKey: 'income.other_taxable',
				...base,
			},
			{
				category: 'tax',
				kind: 'payroll_withholding',
				amountMinor: data.withholdings.incomeTax,
				labelKey: 'tax.income_tax_withheld',
				...base,
			},
			{
				category: 'tax',
				kind: 'national_insurance',
				amountMinor: data.withholdings.bituachLeumiEmployee,
				labelKey: 'tax.bituach_leumi',
				...base,
			},
			{
				category: 'tax',
				kind: 'health_tax',
				amountMinor: data.withholdings.masBriut,
				labelKey: 'tax.mas_briut',
				...base,
			},
		].filter((e) => e.amountMinor > 0n)
	},
}
