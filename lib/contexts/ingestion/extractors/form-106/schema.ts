import { z } from 'zod'

const MoneyMinor = z.coerce.bigint()

export const Form106Schema = z.object({
	taxYear: z.number().int(),
	employer: z.object({
		name: z.string(),
		taxId: z.string(),
		employeeId: z.string(),
	}),
	personal: z.object({
		idNumber: z.string(),
		fullName: z.string(),
	}),
	income: z.object({
		grossSalary: MoneyMinor,
		bonuses: MoneyMinor.default(0n),
		equityComp102Ordinary: MoneyMinor.default(0n),
		equityComp102Cg: MoneyMinor.default(0n),
		equityComp3i: MoneyMinor.default(0n),
		otherTaxable: MoneyMinor.default(0n),
	}),
	withholdings: z.object({
		incomeTax: MoneyMinor,
		bituachLeumiEmployee: MoneyMinor,
		masBriut: MoneyMinor,
	}),
	pensionContributions: z.object({
		employee: MoneyMinor,
		employer: MoneyMinor,
		pitzuimEmployer: MoneyMinor,
	}),
	kerenHishtalmut: z
		.object({
			employee: MoneyMinor,
			employer: MoneyMinor,
		})
		.optional(),
	creditPoints: z.number().optional(),
	sourceLabelHe: z.record(z.string(), z.string()).optional(),
})

export type Form106 = z.infer<typeof Form106Schema>
