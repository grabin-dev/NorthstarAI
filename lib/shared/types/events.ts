import type { TraceId } from './identifiers'

export type EventKind =
	| 'DocumentIngested'
	| 'DocumentClassified'
	| 'ExtractionCompleted'
	| 'ExtractionFailed'
	| 'LiquidityRecomputed'
	| 'AnomalyDetected'
	| 'AlertCreated'
	| 'ExpectedFormOverdue'
	| 'UserOnboarded'
	| 'ProfileUpdated'
	| 'MarketPriceUpdated'
	| 'FxRateUpdated'

export type DomainEvent<K extends EventKind, P> = {
	kind: K
	occurredAt: string
	payload: P
	traceId?: TraceId
}
