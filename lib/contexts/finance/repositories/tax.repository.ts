import type { CreateTaxEvent } from '../domain/types'

export interface ITaxRepository {
	create(event: CreateTaxEvent): Promise<{ id: string }>
}
