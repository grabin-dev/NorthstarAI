export type IncomeEventKind =
	| 'salary'
	| 'bonus'
	| 'rsu_vest_income'
	| 'espp_purchase_income'
	| 'interest'
	| 'dividend'
	| 'rental'
	| 'other'

export type TaxEventKind =
	| 'payroll_withholding'
	| 'national_insurance'
	| 'health_tax'
	| 'capital_gains_tax'
	| '102_ordinary_income_tax'
	| '102_capital_gains_tax'

export type CreateIncomeEvent = {
	userId: string
	eventDate: string
	kind: IncomeEventKind
	amountMinor: bigint
	currency: string
	employer?: string | undefined
	sourceDocId: string
	extractionVersionId: string
	sourceLabelHe?: string | undefined
}

export type CreateTaxEvent = {
	userId: string
	eventDate: string
	kind: TaxEventKind
	amountMinor: bigint
	currency: string
	sourceDocId: string
	extractionVersionId: string
}
