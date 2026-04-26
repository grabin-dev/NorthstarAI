import type { DomainEvent, EventKind } from '@/lib/shared/types/events'

export type EventHandler<K extends EventKind = EventKind> = (
	event: DomainEvent<K, unknown>,
) => Promise<void>

export interface IEventBus {
	publish(event: DomainEvent<EventKind, unknown>): Promise<void>
	subscribe<K extends EventKind>(kind: K, handler: EventHandler<K>): Disposable
}
