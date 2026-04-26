import type { IMemoryClient } from './interfaces'

/**
 * Mem0 Cloud client.
 * TODO: Phase 1 — integrate with Mem0 Cloud REST API.
 */
export class Mem0CloudClient implements IMemoryClient {
	// biome-ignore lint/correctness/noUnusedPrivateClassMembers: will be used in Phase 1
	private readonly apiKey: string

	constructor(apiKey: string) {
		this.apiKey = apiKey
	}

	async add(
		_userId: string,
		_content: string,
		_metadata?: Record<string, unknown> | undefined,
	): Promise<{ id: string }> {
		// TODO: Phase 1 — call Mem0 Cloud API
		return { id: `stub-${Date.now()}` }
	}

	async search(
		_userId: string,
		_query: string,
		_k?: number | undefined,
	): Promise<Array<{ id: string; content: string; score: number }>> {
		// TODO: Phase 1 — call Mem0 Cloud API
		return []
	}

	async list(_userId: string): Promise<Array<{ id: string; content: string }>> {
		// TODO: Phase 1 — call Mem0 Cloud API
		return []
	}

	async delete(_memoryId: string): Promise<void> {
		// TODO: Phase 1 — call Mem0 Cloud API
	}
}

/**
 * Mem0 self-hosted client.
 * TODO: Phase 1 — integrate with self-hosted Mem0 REST API.
 */
export class Mem0SelfhostClient implements IMemoryClient {
	// biome-ignore lint/correctness/noUnusedPrivateClassMembers: will be used in Phase 1
	private readonly baseUrl: string

	constructor(baseUrl: string) {
		this.baseUrl = baseUrl
	}

	async add(
		_userId: string,
		_content: string,
		_metadata?: Record<string, unknown> | undefined,
	): Promise<{ id: string }> {
		// TODO: Phase 1 — call self-hosted Mem0 API
		return { id: `stub-${Date.now()}` }
	}

	async search(
		_userId: string,
		_query: string,
		_k?: number | undefined,
	): Promise<Array<{ id: string; content: string; score: number }>> {
		// TODO: Phase 1 — call self-hosted Mem0 API
		return []
	}

	async list(_userId: string): Promise<Array<{ id: string; content: string }>> {
		// TODO: Phase 1 — call self-hosted Mem0 API
		return []
	}

	async delete(_memoryId: string): Promise<void> {
		// TODO: Phase 1 — call self-hosted Mem0 API
	}
}
