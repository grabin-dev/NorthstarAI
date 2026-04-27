import type { Alert, AlertKind, AlertSeverity, SuggestedAction } from '../domain/types'

export type CreateAlertInput = {
	userId: string
	householdId?: string | null
	kind: AlertKind
	severity: AlertSeverity
	payload?: Record<string, unknown> | null
	messageHe: string
	messageEn: string
	suggestedActions?: SuggestedAction[]
}

export type AlertFilters = {
	status?: 'unread' | 'read' | 'dismissed' | undefined
	kind?: AlertKind | undefined
	severity?: AlertSeverity | undefined
}

export interface IAlertRepository {
	create(input: CreateAlertInput): Promise<{ id: string }>
	listByUserId(userId: string, filters?: AlertFilters): Promise<Alert[]>
	countUnreadByUserId(userId: string): Promise<number>
	markRead(alertId: string): Promise<void>
	dismiss(alertId: string): Promise<void>
	/** Check if an alert with matching kind+payload combo already exists (to avoid duplicates) */
	existsByKindAndPayload(
		userId: string,
		kind: AlertKind,
		payloadMatch: Record<string, unknown>,
	): Promise<boolean>
}
