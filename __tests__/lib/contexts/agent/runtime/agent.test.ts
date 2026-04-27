import { describe, expect, it, vi } from 'vitest'

// Mock the 'ai' module so we don't need real AI SDK at test time
vi.mock('ai', () => ({
	streamText: vi.fn(),
	tool: vi.fn((def: any) => def),
	stepCountIs: vi.fn((n: number) => ({ __stop: 'stepCount', n })),
}))

import { streamText } from 'ai'
import { runAgentTurn } from '@/lib/contexts/agent/runtime/agent'

const mockStreamText = vi.mocked(streamText)

describe('runAgentTurn', () => {
	it('calls streamText with system prompt + user message and returns a Response', async () => {
		const fakeResponse = new Response('ok')
		mockStreamText.mockReturnValue({
			toUIMessageStreamResponse: () => fakeResponse,
		} as any)

		const result = await runAgentTurn({
			userId: 'u-1',
			conversationId: 'c-1',
			channel: 'web',
			message: 'what was my gross salary?',
			tools: [],
			model: {} as any,
			systemPrompt: 'you are a planner',
		})

		expect(result).toBe(fakeResponse)
		expect(mockStreamText).toHaveBeenCalledWith(
			expect.objectContaining({
				system: 'you are a planner',
				stopWhen: expect.objectContaining({ __stop: 'stepCount', n: 5 }),
			}),
		)
	})

	it('passes tools converted to AI SDK format', async () => {
		mockStreamText.mockReturnValue({
			toUIMessageStreamResponse: () => new Response('ok'),
		} as any)

		const mockExecute = vi.fn().mockResolvedValue({ result: 'test' })
		const { z } = await import('zod')

		await runAgentTurn({
			userId: 'u-1',
			conversationId: 'c-1',
			channel: 'web',
			message: 'test',
			tools: [
				{
					name: 'test_tool',
					description: 'a test tool',
					schema: z.object({ query: z.string() }),
					execute: mockExecute,
				},
			],
			model: {} as any,
			systemPrompt: 'system',
		})

		expect(mockStreamText).toHaveBeenCalledWith(
			expect.objectContaining({
				tools: expect.objectContaining({
					test_tool: expect.objectContaining({
						description: 'a test tool',
					}),
				}),
			}),
		)
	})
})
