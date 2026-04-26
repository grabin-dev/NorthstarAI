import { z } from 'zod'
import type { ToolDefinition } from './types'

const GetDocumentExcerptSchema = z.object({
	documentId: z.string(),
})

export type GetDocumentDep = (
	documentId: string,
	userId: string,
) => Promise<{
	id: string
	title: string
	docType: string | null
	uploadedAt: string
}>

export function createGetDocumentExcerptTool(deps: {
	getDocument: GetDocumentDep
}): ToolDefinition {
	return {
		name: 'get_document_excerpt',
		description: 'Retrieve metadata for a specific document by its ID.',
		schema: GetDocumentExcerptSchema,
		async execute(args: unknown, context: { userId: string }) {
			const parsed = GetDocumentExcerptSchema.parse(args)
			const doc = await deps.getDocument(parsed.documentId, context.userId)
			return {
				id: doc.id,
				title: doc.title,
				docType: doc.docType,
				uploadedAt: doc.uploadedAt,
			}
		},
	}
}
