import type { z } from 'zod'

export type ClassifierHint = {
	filenamePattern?: RegExp | undefined
	textKeywords?: string[] | undefined
	issuerSignatures?: string[] | undefined
}

export type ExtractorInput = {
	documentId: string
	userId: string
	text: string
	blobUrl: string
	filename: string
	mime: string
}

export type Gap = {
	field: string
	reason: string
}

export type ExtractorResult<T> =
	| { status: 'ok'; data: T; confidence: number }
	| { status: 'partial'; data: Partial<T>; gaps: Gap[]; confidence: number }
	| { status: 'needs_review'; data: Partial<T>; reason: string }
	| { status: 'failed'; reason: string }

export interface IExtractor<TOutput = unknown> {
	key: string
	displayName: { he: string; en: string }
	jurisdiction: string
	classifierHints: ClassifierHint[]
	outputSchema: z.ZodSchema<TOutput>
	extract(input: ExtractorInput): Promise<ExtractorResult<TOutput>>
}
