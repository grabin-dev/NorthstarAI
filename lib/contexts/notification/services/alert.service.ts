import type { Jurisdiction } from '@/lib/contexts/identity/domain/types'
import type { IDocumentRepository } from '@/lib/contexts/ingestion/repositories/document.repository'
import { logger } from '@/lib/shared/telemetry/logger'
import type { Alert, AlertKind, AlertPreferences, AlertSeverity, SuggestedAction } from '../domain/types'
import type {
	AlertFilters,
	CreateAlertInput,
	IAlertRepository,
} from '../repositories/alert.repository'
import type { IExpectedFormRepository } from '../repositories/expected-form.repository'

// ---- IL deadline calendar ----
type DeadlineEntry = {
	formKey: string
	kind: AlertKind
	severity: AlertSeverity
	/** Month in which the alert is created (1-based) */
	createMonth: number
	/** Due date expressed as MM-DD */
	dueMmDd: string
	messageEn: (year: number) => string
	messageHe: (year: number) => string
	actionLabelEn: string
	actionLabelHe: string
	actionHref: string
	external?: boolean
}

const IL_ANNUAL_DEADLINES: DeadlineEntry[] = [
	{
		formKey: 'form_106',
		kind: 'upcoming_deadline',
		severity: 'urgent',
		createMonth: 1, // January
		dueMmDd: '04-30',
		messageEn: (y) => `Upload Form 106 for ${y} by April 30`,
		messageHe: (y) => `יש להעלות טופס 106 לשנת ${y} עד 30 באפריל`,
		actionLabelEn: 'Upload now',
		actionLabelHe: 'העלאה עכשיו',
		actionHref: '/upload',
	},
	{
		formKey: 'schwab_holdings',
		kind: 'document_available',
		severity: 'upcoming',
		createMonth: 2, // February
		dueMmDd: '03-31',
		messageEn: (y) => `Schwab year-end statement for ${y} is usually available now`,
		messageHe: (y) => `דוח שנתי של שוואב לשנת ${y} בדרך כלל זמין כעת`,
		actionLabelEn: 'Upload now',
		actionLabelHe: 'העלאה עכשיו',
		actionHref: '/upload',
	},
	{
		formKey: 'trustee_statement',
		kind: 'tax_filing_reminder',
		severity: 'upcoming',
		createMonth: 3, // March
		dueMmDd: '04-30',
		messageEn: (y) => `Request your trustee statement for ${y} from your plan administrator`,
		messageHe: (y) => `יש לבקש את דוח הנאמן לשנת ${y} ממנהל התוכנית שלך`,
		actionLabelEn: 'Learn more',
		actionLabelHe: 'מידע נוסף',
		actionHref: 'https://www.gov.il/he/departments/topics/tax-reports',
		external: true,
	},
]

export class AlertService {
	constructor(
		private readonly alertRepo: IAlertRepository,
		private readonly expectedFormRepo: IExpectedFormRepository,
		private readonly docRepo: IDocumentRepository,
	) {}

	// ---- Read operations ----

	async listAlerts(userId: string, filters?: AlertFilters): Promise<Alert[]> {
		return this.alertRepo.listByUserId(userId, filters)
	}

	async countUnread(userId: string): Promise<number> {
		return this.alertRepo.countUnreadByUserId(userId)
	}

	async markRead(alertId: string): Promise<void> {
		return this.alertRepo.markRead(alertId)
	}

	async dismiss(alertId: string): Promise<void> {
		return this.alertRepo.dismiss(alertId)
	}

	// ---- Missing-form checks ----

	async checkMissingForms(userId: string): Promise<number> {
		const expectedForms = await this.expectedFormRepo.listByUserId(userId, {
			status: 'expected',
		})
		const today = new Date().toISOString().slice(0, 10)
		let created = 0

		for (const ef of expectedForms) {
			if (ef.dueBy >= today) continue // not overdue yet

			// Check if user has uploaded this form type for the period
			const docs = await this.docRepo.findByUserId(userId, { limit: 200 })
			const hasDoc = docs.some(
				(d) =>
					d.detectedDocType === ef.formKey &&
					d.detectedYear?.toString() === ef.period,
			)

			if (hasDoc) {
				// Mark fulfilled
				await this.expectedFormRepo.markFulfilled(ef.id, '')
				continue
			}

			// Mark overdue
			await this.expectedFormRepo.markOverdue(ef.id)

			// Create alert if one doesn't already exist
			const exists = await this.alertRepo.existsByKindAndPayload(userId, 'missing_document', {
				formKey: ef.formKey,
				period: ef.period,
			})
			if (exists) continue

			const formLabel = FORM_LABELS[ef.formKey] ?? { en: ef.formKey, he: ef.formKey }
			await this.alertRepo.create({
				userId,
				kind: 'missing_document',
				severity: 'urgent',
				payload: { formKey: ef.formKey, period: ef.period, dueBy: ef.dueBy },
				messageEn: `Your ${formLabel.en} for ${ef.period} has not been uploaded. Deadline was ${ef.dueBy}.`,
				messageHe: `${formLabel.he} שלך לשנת ${ef.period} טרם הועלה. המועד האחרון: ${formatDateHe(ef.dueBy)}.`,
				suggestedActions: [
					{
						labelEn: 'Upload now',
						labelHe: 'העלאה עכשיו',
						href: '/upload',
					},
				],
			})
			created++
		}

		return created
	}

	// ---- Annual reminder generation ----

	async generateAnnualReminders(userId: string, jurisdiction: Jurisdiction): Promise<number> {
		const deadlines = jurisdiction === 'IL' ? IL_ANNUAL_DEADLINES : []
		if (deadlines.length === 0) return 0

		const now = new Date()
		const currentMonth = now.getMonth() + 1 // 1-based
		const previousYear = now.getFullYear() - 1
		let created = 0

		for (const deadline of deadlines) {
			if (deadline.createMonth !== currentMonth) continue

			// Check if alert already exists for this period
			const payloadMatch = {
				formKey: deadline.formKey,
				period: String(previousYear),
				reminderType: deadline.kind,
			}
			const exists = await this.alertRepo.existsByKindAndPayload(
				userId,
				deadline.kind,
				payloadMatch,
			)
			if (exists) continue

			// Create expected form entry if not exists
			const existingForm = await this.expectedFormRepo.findByUserFormPeriod(
				userId,
				deadline.formKey,
				String(previousYear),
			)
			if (!existingForm) {
				await this.expectedFormRepo.create({
					userId,
					formKey: deadline.formKey,
					dueBy: `${now.getFullYear()}-${deadline.dueMmDd}`,
					period: String(previousYear),
				})
			}

			// Create alert
			const actions: SuggestedAction[] = [
				{
					labelEn: deadline.actionLabelEn,
					labelHe: deadline.actionLabelHe,
					href: deadline.actionHref,
					...(deadline.external ? { external: true } : {}),
				},
			]

			await this.alertRepo.create({
				userId,
				kind: deadline.kind,
				severity: deadline.severity,
				payload: payloadMatch,
				messageEn: deadline.messageEn(previousYear),
				messageHe: deadline.messageHe(previousYear),
				suggestedActions: actions,
			})
			created++
		}

		return created
	}

	// ---- Bulk cron: check all users ----

	async runDailyCheck(
		userIds: string[],
		getUserJurisdiction: (userId: string) => Promise<Jurisdiction>,
	): Promise<{ checked: number; alertsCreated: number }> {
		let alertsCreated = 0

		for (const userId of userIds) {
			try {
				const jurisdiction = await getUserJurisdiction(userId)
				alertsCreated += await this.generateAnnualReminders(userId, jurisdiction)
				alertsCreated += await this.checkMissingForms(userId)
			} catch (err) {
				logger.error(
					{
						userId,
						error: err instanceof Error ? err.message : String(err),
					},
					'alert.service: error processing user',
				)
			}
		}

		return { checked: userIds.length, alertsCreated }
	}
}

// ---- Helpers ----

const FORM_LABELS: Record<string, { en: string; he: string }> = {
	form_106: { en: 'Form 106', he: 'טופס 106' },
	schwab_holdings: { en: 'Schwab Holdings Statement', he: 'דוח אחזקות שוואב' },
	trustee_statement: { en: 'Trustee Statement', he: 'דוח נאמן' },
}

function formatDateHe(dateStr: string): string {
	const months: Record<string, string> = {
		'01': 'בינואר',
		'02': 'בפברואר',
		'03': 'במרץ',
		'04': 'באפריל',
		'05': 'במאי',
		'06': 'ביוני',
		'07': 'ביולי',
		'08': 'באוגוסט',
		'09': 'בספטמבר',
		'10': 'באוקטובר',
		'11': 'בנובמבר',
		'12': 'בדצמבר',
	}
	const parts = dateStr.split('-')
	if (parts.length !== 3) return dateStr
	const day = parseInt(parts[2]!, 10)
	const monthHe = months[parts[1]!] ?? parts[1]
	return `${day} ${monthHe}`
}
