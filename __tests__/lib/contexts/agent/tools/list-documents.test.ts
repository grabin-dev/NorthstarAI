import { describe, expect, it, vi } from 'vitest'
import {
	createListDocumentsTool,
	type ListDocumentsDep,
} from '@/lib/contexts/agent/tools/list-documents'

function makeDep(
	docs: Array<{
		id: string
		originalFilename: string
		detectedDocType: string | null
		uploadedAt: Date
	}>,
): ListDocumentsDep {
	return vi.fn().mockResolvedValue(docs)
}

const NOW = new Date('2025-06-15T12:00:00Z')

const SAMPLE_DOCS = [
	{
		id: 'doc-1',
		originalFilename: 'form106.pdf',
		detectedDocType: 'form_106',
		uploadedAt: NOW,
	},
	{
		id: 'doc-2',
		originalFilename: 'schwab.pdf',
		detectedDocType: 'schwab_holdings',
		uploadedAt: NOW,
	},
	{
		id: 'doc-3',
		originalFilename: 'unknown.pdf',
		detectedDocType: null,
		uploadedAt: NOW,
	},
]

describe('createListDocumentsTool', () => {
	it('returns a valid ToolDefinition', () => {
		const tool = createListDocumentsTool({ listDocuments: makeDep([]) })
		expect(tool.name).toBe('list_documents')
		expect(tool.description).toBeTruthy()
		expect(tool.schema).toBeDefined()
		expect(tool.execute).toBeInstanceOf(Function)
	})

	it('lists all documents when no filters provided', async () => {
		const dep = makeDep(SAMPLE_DOCS)
		const tool = createListDocumentsTool({ listDocuments: dep })

		const result = (await tool.execute({}, { userId: 'u-1' })) as {
			documents: unknown[]
			total: number
		}

		expect(dep).toHaveBeenCalledWith('u-1', { limit: undefined })
		expect(result.total).toBe(3)
		expect(result.documents).toHaveLength(3)
		expect(result.documents[0]).toEqual({
			id: 'doc-1',
			filename: 'form106.pdf',
			docType: 'form_106',
			uploadedAt: NOW.toISOString(),
		})
	})

	it('passes limit to the dependency', async () => {
		const dep = makeDep(SAMPLE_DOCS.slice(0, 1))
		const tool = createListDocumentsTool({ listDocuments: dep })

		await tool.execute({ limit: 1 }, { userId: 'u-1' })

		expect(dep).toHaveBeenCalledWith('u-1', { limit: 1 })
	})

	it('filters by docType client-side', async () => {
		const dep = makeDep(SAMPLE_DOCS)
		const tool = createListDocumentsTool({ listDocuments: dep })

		const result = (await tool.execute(
			{ docType: 'form_106' },
			{ userId: 'u-1' },
		)) as { documents: Array<{ docType: string | null }>; total: number }

		expect(result.total).toBe(1)
		expect(result.documents[0]!.docType).toBe('form_106')
	})

	it('returns empty list when no documents exist', async () => {
		const dep = makeDep([])
		const tool = createListDocumentsTool({ listDocuments: dep })

		const result = (await tool.execute({}, { userId: 'u-1' })) as {
			documents: unknown[]
			total: number
		}

		expect(result.total).toBe(0)
		expect(result.documents).toEqual([])
	})

	it('coerces string limit to number', async () => {
		const dep = makeDep([])
		const tool = createListDocumentsTool({ listDocuments: dep })

		await tool.execute({ limit: '5' }, { userId: 'u-1' })

		expect(dep).toHaveBeenCalledWith('u-1', { limit: 5 })
	})
})
