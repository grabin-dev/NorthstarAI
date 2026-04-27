export interface IBlobClient {
	upload(key: string, data: Buffer, contentType: string): Promise<{ url: string }>
	/** Downloads the bytes for a previously-uploaded object by key. */
	download(key: string): Promise<Buffer>
	getSignedUrl(key: string, expiresInSecs?: number | undefined): Promise<string>
	delete(key: string): Promise<void>
}

export interface ILLMClient {
	chat(params: {
		model: string
		messages: Array<{ role: string; content: string }>
		temperature?: number | undefined
		responseFormat?: unknown
	}): Promise<{
		content: string
		model: string
		tokensIn: number
		tokensOut: number
		costUsdMilli: number
	}>
}

export interface IMemoryClient {
	add(
		userId: string,
		content: string,
		metadata?: Record<string, unknown> | undefined,
	): Promise<{ id: string }>
	search(
		userId: string,
		query: string,
		k?: number | undefined,
	): Promise<Array<{ id: string; content: string; score: number }>>
	list(userId: string): Promise<Array<{ id: string; content: string }>>
	delete(memoryId: string): Promise<void>
}

// Declarative via vercel.json in prod, NodeCron in dev.
// Phase 0 leaves this as interface only.
// biome-ignore lint/complexity/noBannedTypes: placeholder for Phase 1
export type ISchedulerClient = {}
