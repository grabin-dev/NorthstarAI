import { z } from 'zod'
import type { ToolDefinition } from './types'

const ListDocumentsSchema = z.object({
	limit: z.coerce.number().optional(),
	docType: z.string().optional(),
})

export type DocumentResult = {
	id: string
	filename: string
	docType: string | null
	uploadedAt: string
}

export type ListDocumentsDep = (
	userId: string,
	opts: { limit?: number | undefined },
) => Promise<
	Array<{
		id: string
		originalFilename: string
		detectedDocType: string | null
		uploadedAt: Date
	}>
>

export function createListDocumentsTool(deps: {
	listDocuments: ListDocumentsDep
}): ToolDefinition {
	return {
		name: 'list_documents',
		description:
			"List the user's uploaded documents. Optionally filter by document type and limit the number of results.",
		schema: ListDocumentsSchema,
		async execute(args: unknown, context: { userId: string }) {
			const parsed = ListDocumentsSchema.parse(args)
			const docs = await deps.listDocuments(context.userId, {
				limit: parsed.limit,
			})

			let results: DocumentResult[] = docs.map((d) => ({
				id: d.id,
				filename: d.originalFilename,
				docType: d.detectedDocType,
				uploadedAt: d.uploadedAt.toISOString(),
			}))

			if (parsed.docType) {
				results = results.filter((d) => d.docType === parsed.docType)
			}

			return { documents: results, total: results.length }
		},
	}
}
