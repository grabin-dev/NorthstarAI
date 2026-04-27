import { z } from 'zod'

// ---- Alert kinds ----
export const AlertKindSchema = z.enum([
	'missing_document',
	'upcoming_deadline',
	'document_available',
	'tax_filing_reminder',
])
export type AlertKind = z.infer<typeof AlertKindSchema>

// ---- Severity ----
export const AlertSeveritySchema = z.enum(['urgent', 'upcoming', 'info'])
export type AlertSeverity = z.infer<typeof AlertSeveritySchema>

// ---- Suggested action (stored as JSONB) ----
export type SuggestedAction = {
	labelEn: string
	labelHe: string
	href: string
	external?: boolean
}

// ---- Alert domain object ----
export type Alert = {
	id: string
	userId: string
	householdId: string | null
	kind: AlertKind
	severity: AlertSeverity
	payload: Record<string, unknown> | null
	messageHe: string
	messageEn: string
	suggestedActions: SuggestedAction[]
	createdAt: Date
	deliveredAt: Date | null
	dismissedAt: Date | null
}

// ---- Expected-form statuses ----
export const ExpectedFormStatusSchema = z.enum(['expected', 'fulfilled', 'overdue', 'skipped'])
export type ExpectedFormStatus = z.infer<typeof ExpectedFormStatusSchema>

// ---- Expected form domain object ----
export type ExpectedForm = {
	id: string
	userId: string
	formKey: string
	dueBy: string // date string  YYYY-MM-DD
	period: string // e.g. "2025"
	status: ExpectedFormStatus
}

// ---- Notification preferences (stored in user's onboarding_state) ----
export const NotificationChannelSchema = z.enum(['in_app', 'email', 'telegram'])
export type NotificationChannel = z.infer<typeof NotificationChannelSchema>

export type AlertPreferences = {
	enabledKinds: AlertKind[]
	channels: NotificationChannel[]
}

export const DEFAULT_ALERT_PREFERENCES: AlertPreferences = {
	enabledKinds: [
		'missing_document',
		'upcoming_deadline',
		'document_available',
		'tax_filing_reminder',
	],
	channels: ['in_app'],
}
