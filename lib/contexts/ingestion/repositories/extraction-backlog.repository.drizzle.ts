import { eq } from 'drizzle-orm'
import type { DrizzleClient } from '@/lib/shared/db/client'
import { extractionBacklog } from '../db/schema'
import type {
	BacklogItem,
	CreateBacklogInput,
	IExtractionBacklogRepository,
} from './extraction-backlog.repository'

export class DrizzleExtractionBacklogRepository implements IExtractionBacklogRepository {
	constructor(private db: DrizzleClient) {}

	async create(input: CreateBacklogInput): Promise<{ id: string }> {
		const rows = await this.db
			.insert(extractionBacklog)
			.values({
				userId: input.userId,
				documentId: input.documentId,
				sha256: input.sha256,
				suggestedFormKey: input.suggestedFormKey,
				classifierOutput: input.classifierOutput as object,
				textExcerptRedacted: input.textExcerptRedacted,
				userDescription: input.userDescription,
			})
			.returning({ id: extractionBacklog.id })
		return { id: rows[0]!.id }
	}

	async listByUserId(userId: string): Promise<BacklogItem[]> {
		const rows = await this.db
			.select()
			.from(extractionBacklog)
			.where(eq(extractionBacklog.userId, userId))
		return rows.map((r) => ({
			id: r.id,
			userId: r.userId,
			documentId: r.documentId,
			sha256: r.sha256,
			suggestedFormKey: r.suggestedFormKey,
			classifierOutput: r.classifierOutput,
			textExcerptRedacted: r.textExcerptRedacted ?? '',
			userDescription: r.userDescription,
			createdAt: r.reportedAt,
		}))
	}
}
