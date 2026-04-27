import { and, desc, eq, isNull, isNotNull, sql } from 'drizzle-orm'
import type { DrizzleClient } from '@/lib/shared/db/client'
import { alerts } from '../db/schema'
import type { Alert, AlertKind, AlertSeverity, SuggestedAction } from '../domain/types'
import type {
	AlertFilters,
	CreateAlertInput,
	IAlertRepository,
} from './alert.repository'

function rowToAlert(row: typeof alerts.$inferSelect): Alert {
	return {
		id: row.id,
		userId: row.userId,
		householdId: row.householdId ?? null,
		kind: row.kind as AlertKind,
		severity: row.severity as AlertSeverity,
		payload: (row.payload as Record<string, unknown>) ?? null,
		messageHe: row.messageHe,
		messageEn: row.messageEn,
		suggestedActions: (row.suggestedActions as SuggestedAction[]) ?? [],
		createdAt: row.createdAt,
		deliveredAt: row.deliveredAt ?? null,
		dismissedAt: row.dismissedAt ?? null,
	}
}

export class DrizzleAlertRepository implements IAlertRepository {
	constructor(private readonly db: DrizzleClient) {}

	async create(input: CreateAlertInput): Promise<{ id: string }> {
		const rows = await this.db
			.insert(alerts)
			.values({
				userId: input.userId,
				householdId: input.householdId ?? null,
				kind: input.kind,
				severity: input.severity,
				payload: (input.payload ?? null) as object | null,
				messageHe: input.messageHe,
				messageEn: input.messageEn,
				suggestedActions: (input.suggestedActions ?? []) as object[],
			})
			.returning({ id: alerts.id })
		return { id: rows[0]!.id }
	}

	async listByUserId(userId: string, filters?: AlertFilters): Promise<Alert[]> {
		const conditions = [eq(alerts.userId, userId)]

		if (filters?.status === 'unread') {
			conditions.push(isNull(alerts.deliveredAt))
			conditions.push(isNull(alerts.dismissedAt))
		} else if (filters?.status === 'read') {
			conditions.push(isNotNull(alerts.deliveredAt))
			conditions.push(isNull(alerts.dismissedAt))
		} else if (filters?.status === 'dismissed') {
			conditions.push(isNotNull(alerts.dismissedAt))
		}

		if (filters?.kind) {
			conditions.push(eq(alerts.kind, filters.kind))
		}

		if (filters?.severity) {
			conditions.push(eq(alerts.severity, filters.severity))
		}

		const rows = await this.db
			.select()
			.from(alerts)
			.where(and(...conditions))
			.orderBy(desc(alerts.createdAt))
			.limit(100)

		return rows.map(rowToAlert)
	}

	async countUnreadByUserId(userId: string): Promise<number> {
		const result = await this.db
			.select({ count: sql<number>`count(*)::int` })
			.from(alerts)
			.where(
				and(
					eq(alerts.userId, userId),
					isNull(alerts.deliveredAt),
					isNull(alerts.dismissedAt),
				),
			)
		return result[0]?.count ?? 0
	}

	async markRead(alertId: string): Promise<void> {
		await this.db
			.update(alerts)
			.set({ deliveredAt: new Date() })
			.where(eq(alerts.id, alertId))
	}

	async dismiss(alertId: string): Promise<void> {
		await this.db
			.update(alerts)
			.set({ dismissedAt: new Date() })
			.where(eq(alerts.id, alertId))
	}

	async existsByKindAndPayload(
		userId: string,
		kind: AlertKind,
		payloadMatch: Record<string, unknown>,
	): Promise<boolean> {
		const rows = await this.db
			.select({ id: alerts.id })
			.from(alerts)
			.where(
				and(
					eq(alerts.userId, userId),
					eq(alerts.kind, kind),
					sql`${alerts.payload} @> ${JSON.stringify(payloadMatch)}::jsonb`,
				),
			)
			.limit(1)
		return rows.length > 0
	}
}
