import type { ExpectedForm, ExpectedFormStatus } from '../domain/types'

export type CreateExpectedFormInput = {
	userId: string
	formKey: string
	dueBy: string // YYYY-MM-DD
	period: string // e.g. "2025"
}

export interface IExpectedFormRepository {
	create(input: CreateExpectedFormInput): Promise<{ id: string }>
	listByUserId(userId: string, filters?: { status?: ExpectedFormStatus }): Promise<ExpectedForm[]>
	markFulfilled(id: string, documentId: string): Promise<void>
	markOverdue(id: string): Promise<void>
	/** Find expected forms that are past due date and still in 'expected' status */
	listOverdue(): Promise<ExpectedForm[]>
	/** Find an existing expected form to avoid duplicates */
	findByUserFormPeriod(
		userId: string,
		formKey: string,
		period: string,
	): Promise<ExpectedForm | null>
}
