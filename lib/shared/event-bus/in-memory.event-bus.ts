import type { DomainEvent, EventKind } from '@/lib/shared/types/events'
import type { EventHandler, IEventBus } from './types'

export class InMemoryEventBus implements IEventBus {
	private handlers = new Map<EventKind, Set<EventHandler>>()

	publish(event: DomainEvent<EventKind, unknown>): Promise<void> {
		const set = this.handlers.get(event.kind)
		if (!set) return Promise.resolve()
		const promises = [...set].map((handler) => handler(event))
		return Promise.all(promises).then(() => undefined)
	}

	subscribe<K extends EventKind>(kind: K, handler: EventHandler<K>): Disposable {
		let set = this.handlers.get(kind)
		if (!set) {
			set = new Set()
			this.handlers.set(kind, set)
		}
		const h = handler as EventHandler
		set.add(h)
		return {
			[Symbol.dispose]() {
				set.delete(h)
			},
		}
	}
}
