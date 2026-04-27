import { describe, expect, it, vi, beforeEach } from 'vitest'
import { createRememberTool, createForgetTool } from '@/lib/contexts/agent/tools/remember'
import type { IMemoryClient } from '@/lib/shared/clients/interfaces'

function mockMemoryClient(overrides: Partial<IMemoryClient> = {}): IMemoryClient {
	return {
		add: vi.fn().mockResolvedValue({ id: 'mem-1' }),
		search: vi.fn().mockResolvedValue([]),
		list: vi.fn().mockResolvedValue([]),
		delete: vi.fn().mockResolvedValue(undefined),
		...overrides,
	}
}

const context = { userId: 'u-1' }

describe('createRememberTool', () => {
	it('returns a valid ToolDefinition', () => {
		const tool = createRememberTool({ memoryClient: mockMemoryClient() })
		expect(tool.name).toBe('remember')
		expect(tool.description).toBeDefined()
		expect(tool.schema).toBeDefined()
		expect(tool.execute).toBeInstanceOf(Function)
	})

	it('saves a memory and returns the ID', async () => {
		const client = mockMemoryClient()
		const tool = createRememberTool({ memoryClient: client })

		const result = (await tool.execute(
			{ content: 'User prefers ILS for salary display' },
			context,
		)) as { saved: boolean; memoryId: string }

		expect(result.saved).toBe(true)
		expect(result.memoryId).toBe('mem-1')
		expect(client.add).toHaveBeenCalledWith('u-1', 'User prefers ILS for salary display', undefined)
	})

	it('passes metadata through to the client', async () => {
		const client = mockMemoryClient()
		const tool = createRememberTool({ memoryClient: client })

		await tool.execute(
			{ content: 'Has 2 kids', metadata: { category: 'family' } },
			context,
		)

		expect(client.add).toHaveBeenCalledWith('u-1', 'Has 2 kids', { category: 'family' })
	})

	it('returns graceful error when client throws', async () => {
		const client = mockMemoryClient({
			add: vi.fn().mockRejectedValue(new Error('connection refused')),
		})
		const tool = createRememberTool({ memoryClient: client })

		const result = (await tool.execute(
			{ content: 'some fact' },
			context,
		)) as { saved: boolean; error: string }

		expect(result.saved).toBe(false)
		expect(result.error).toContain('Failed to save memory')
	})
})

describe('createForgetTool', () => {
	it('returns a valid ToolDefinition', () => {
		const tool = createForgetTool({ memoryClient: mockMemoryClient() })
		expect(tool.name).toBe('forget')
		expect(tool.description).toBeDefined()
		expect(tool.schema).toBeDefined()
		expect(tool.execute).toBeInstanceOf(Function)
	})

	it('deletes a memory by ID', async () => {
		const client = mockMemoryClient()
		const tool = createForgetTool({ memoryClient: client })

		const result = (await tool.execute(
			{ memoryId: 'mem-42' },
			context,
		)) as { deleted: boolean; memoryId: string }

		expect(result.deleted).toBe(true)
		expect(result.memoryId).toBe('mem-42')
		expect(client.delete).toHaveBeenCalledWith('mem-42')
	})

	it('returns graceful error when client throws', async () => {
		const client = mockMemoryClient({
			delete: vi.fn().mockRejectedValue(new Error('not found')),
		})
		const tool = createForgetTool({ memoryClient: client })

		const result = (await tool.execute(
			{ memoryId: 'mem-999' },
			context,
		)) as { deleted: boolean; error: string }

		expect(result.deleted).toBe(false)
		expect(result.error).toContain('Failed to delete memory')
	})
})
