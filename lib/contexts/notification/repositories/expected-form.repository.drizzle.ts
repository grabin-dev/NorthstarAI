import { and, eq, lt, sql } from 'drizzle-orm'
import type { DrizzleClient } from '@/lib/shared/db/client'
import { expectedForms } from '../db/schema'
import type { ExpectedForm, ExpectedFormStatus } from '../domain/types'
import type {
	CreateExpectedFormInput,
	IExpectedFormRepository,
} from './expected-form.repository'

function rowToExpectedForm(row: typeof expectedForms.$inferSelect): ExpectedForm {
	return {
		id: row.id,
		userId: row.userId,
		formKey: row.formKey,
		dueBy: row.dueBy,
		period: row.period,
		status: row.status as ExpectedFormStatus,
	}
}

export class DrizzleExpectedFormRepository implements IExpectedFormRepository {
	constructor(private readonly db: DrizzleClient) {}

	async create(input: CreateExpectedFormInput): Promise<{ id: string }> {
		const rows = await this.db
			.insert(expectedForms)
			.values({
				userId: input.userId,
				formKey: input.formKey,
				dueBy: input.dueBy,
				period: input.period,
				status: 'expected',
			})
			.returning({ id: expectedForms.id })
		return { id: rows[0]!.id }
	}

	async listByUserId(
		userId: string,
		filters?: { status?: ExpectedFormStatus },
	): Promise<ExpectedForm[]> {
		const conditions = [eq(expectedForms.userId, userId)]

		if (filters?.status) {
			conditions.push(eq(expectedForms.status, filters.status))
		}

		const rows = await this.db
			.select()
			.from(expectedForms)
			.where(and(...conditions))
		return rows.map(rowToExpectedForm)
	}

	async markFulfilled(id: string, _documentId: string): Promise<void> {
		await this.db
			.update(expectedForms)
			.set({ status: 'fulfilled' })
			.where(eq(expectedForms.id, id))
	}

	async markOverdue(id: string): Promise<void> {
		await this.db
			.update(expectedForms)
			.set({ status: 'overdue' })
			.where(eq(expectedForms.id, id))
	}

	async listOverdue(): Promise<ExpectedForm[]> {
		const today = new Date().toISOString().slice(0, 10) // YYYY-MM-DD
		const rows = await this.db
			.select()
			.from(expectedForms)
			.where(
				and(
					eq(expectedForms.status, 'expected'),
					lt(expectedForms.dueBy, today),
				),
			)
		return rows.map(rowToExpectedForm)
	}

	async findByUserFormPeriod(
		userId: string,
		formKey: string,
		period: string,
	): Promise<ExpectedForm | null> {
		const rows = await this.db
			.select()
			.from(expectedForms)
			.where(
				and(
					eq(expectedForms.userId, userId),
					eq(expectedForms.formKey, formKey),
					eq(expectedForms.period, period),
				),
			)
			.limit(1)
		const row = rows[0]
		return row ? rowToExpectedForm(row) : null
	}

	async listAllUsersWithExpected(): Promise<string[]> {
		const rows = await this.db
			.select({ userId: expectedForms.userId })
			.from(expectedForms)
			.where(eq(expectedForms.status, 'expected'))
			.groupBy(expectedForms.userId)
		return rows.map((r) => r.userId)
	}
}
