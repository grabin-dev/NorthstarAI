import pino from 'pino'

const PII_PATTERNS: RegExp[] = [
	/\b\d{9}\b/g, // Israeli ID (9 digits)
	/\b\d{8,12}\b/g, // Bank account numbers (8-12 digits)
	/\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/g, // Card numbers (4x4 digit groups)
]

export function scrubPii(value: string): string {
	let result = value
	for (const pattern of PII_PATTERNS) {
		result = result.replace(pattern, '<REDACTED>')
	}
	return result
}

const isDev = process.env.NODE_ENV !== 'production'

export const logger = pino({
	level: isDev ? 'debug' : 'info',
	serializers: {
		msg: (value: unknown) => {
			if (typeof value === 'string') {
				return scrubPii(value)
			}
			return value
		},
	},
	...(isDev
		? {
				transport: {
					target: 'pino-pretty',
				},
			}
		: {}),
})

export function createChildLogger(bindings: pino.Bindings): pino.Logger {
	return logger.child(bindings)
}
