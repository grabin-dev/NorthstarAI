import { z } from 'zod'
import type { ToolDefinition } from './types'

const CiteDocumentSchema = z.object({
	documentId: z.string(),
	field: z.string().optional(),
})

export type Citation = {
	documentId: string
	field: string | undefined
	deepLink: string
}

function buildDeepLink(documentId: string, field?: string | undefined): string {
	const base = `/documents/${documentId}`
	if (field) {
		return `${base}#field=${encodeURIComponent(field)}`
	}
	return base
}

export function createCiteDocumentTool(): ToolDefinition {
	return {
		name: 'cite_document',
		description:
			'Create a citation reference to a document, optionally targeting a specific field.',
		schema: CiteDocumentSchema,
		async execute(args: unknown, _context: { userId: string }) {
			const parsed = CiteDocumentSchema.parse(args)
			const deepLink = buildDeepLink(parsed.documentId, parsed.field)
			return {
				documentId: parsed.documentId,
				field: parsed.field,
				deepLink,
			} satisfies Citation
		},
	}
}
