import * as Sentry from '@sentry/nextjs'
import { scrubPii } from './logger'

let initialized = false

export function initSentry(): void {
	if (initialized) return

	Sentry.init({
		dsn: process.env.SENTRY_DSN ?? '',
		tracesSampleRate: 0.1,
		beforeSend(event) {
			if (event.request?.data) {
				event.request.data =
					typeof event.request.data === 'string' ? scrubPii(event.request.data) : '<REDACTED>'
			}
			if (event.request?.cookies) {
				const redactedCookies: Record<string, string> = {}
				for (const key of Object.keys(event.request.cookies)) {
					redactedCookies[key] = '<REDACTED>'
				}
				event.request.cookies = redactedCookies as typeof event.request.cookies
			}
			return event
		},
	})

	initialized = true
}

export { Sentry }
