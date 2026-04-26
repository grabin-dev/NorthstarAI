import { describe, expect, it, vi } from 'vitest'
import { InMemoryEventBus } from '@/lib/shared/event-bus/in-memory.event-bus'
import type { DomainEvent } from '@/lib/shared/types/events'

describe('InMemoryEventBus', () => {
	const makeEvent = (
		kind: 'DocumentIngested' = 'DocumentIngested',
	): DomainEvent<typeof kind, unknown> => ({
		kind,
		occurredAt: new Date().toISOString(),
		payload: { docId: '123' },
	})

	it('delivers published events to subscribers', async () => {
		const bus = new InMemoryEventBus()
		const handler = vi.fn().mockResolvedValue(undefined)

		bus.subscribe('DocumentIngested', handler)
		const event = makeEvent()
		await bus.publish(event)

		expect(handler).toHaveBeenCalledOnce()
		expect(handler).toHaveBeenCalledWith(event)
	})

	it('does not deliver to unsubscribed handlers', async () => {
		const bus = new InMemoryEventBus()
		const handler = vi.fn().mockResolvedValue(undefined)

		const sub = bus.subscribe('DocumentIngested', handler)
		sub[Symbol.dispose]()

		await bus.publish(makeEvent())

		expect(handler).not.toHaveBeenCalled()
	})

	it('supports multiple subscribers for same event', async () => {
		const bus = new InMemoryEventBus()
		const handlerA = vi.fn().mockResolvedValue(undefined)
		const handlerB = vi.fn().mockResolvedValue(undefined)

		bus.subscribe('DocumentIngested', handlerA)
		bus.subscribe('DocumentIngested', handlerB)

		await bus.publish(makeEvent())

		expect(handlerA).toHaveBeenCalledOnce()
		expect(handlerB).toHaveBeenCalledOnce()
	})
})
