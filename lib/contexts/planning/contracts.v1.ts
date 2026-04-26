import type { MoneyMinor } from '@/lib/shared/types/money'

export interface IPlanningContract {
	computeLiquidity(userId: string): Promise<{
		totalNetIls: MoneyMinor
		confidence: string
		missingInputs: string[]
		asOf: string
	}>
}
