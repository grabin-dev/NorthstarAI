import { createId, isCuid } from '@paralleldrive/cuid2'

export function generateTraceId(): string {
	return createId()
}

export function isValidTraceId(id: string): boolean {
	return isCuid(id)
}
