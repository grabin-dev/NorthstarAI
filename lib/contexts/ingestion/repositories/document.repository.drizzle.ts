import { and, desc, eq, lt } from 'drizzle-orm'
import type { DrizzleClient } from '@/lib/shared/db/client'
import { documents } from '../db/schema'
import type { Document, IngestVia } from '../domain/types'
import type { CreateDocumentInput, IDocumentRepository } from './document.repository'

function rowToDocument(row: typeof documents.$inferSelect): Document {
	return {
		id: row.id,
		userId: row.userId,
		sha256: row.sha256,
		blobUrl: row.blobUrl,
		thumbnailBlobUrl: row.thumbnailBlobUrl ?? null,
		mime: row.mime,
		originalFilename: row.originalFilename,
		userFilename: row.userFilename ?? null,
		uploadedAt: row.uploadedAt,
		ingestedVia: row.ingestedVia as IngestVia,
		detectedDocType: row.detectedDocType ?? null,
		detectedYear: row.detectedYear ?? null,
		deletedAt: row.deletedAt ?? null,
	}
}

export class DrizzleDocumentRepository implements IDocumentRepository {
	constructor(private readonly db: DrizzleClient) {}

	async findBySha256(userId: string, sha256: string): Promise<Document | null> {
		const rows = await this.db
			.select()
			.from(documents)
			.where(and(eq(documents.userId, userId), eq(documents.sha256, sha256)))
			.limit(1)
		const row = rows[0]
		return row ? rowToDocument(row) : null
	}

	async create(input: CreateDocumentInput): Promise<Document> {
		const rows = await this.db
			.insert(documents)
			.values({
				userId: input.userId,
				sha256: input.sha256,
				blobUrl: input.blobUrl,
				mime: input.mime,
				originalFilename: input.originalFilename,
				ingestedVia: input.ingestedVia,
			})
			.returning()
		return rowToDocument(rows[0]!)
	}

	async findById(id: string): Promise<Document | null> {
		const rows = await this.db
			.select()
			.from(documents)
			.where(eq(documents.id, id))
			.limit(1)
		const row = rows[0]
		return row ? rowToDocument(row) : null
	}

	async findByUserId(
		userId: string,
		opts?: { limit?: number | undefined; cursor?: string | undefined },
	): Promise<Document[]> {
		const limit = opts?.limit ?? 50
		const conditions = [eq(documents.userId, userId)]

		if (opts?.cursor) {
			conditions.push(lt(documents.id, opts.cursor))
		}

		const rows = await this.db
			.select()
			.from(documents)
			.where(and(...conditions))
			.orderBy(desc(documents.uploadedAt))
			.limit(limit)

		return rows.map(rowToDocument)
	}

	async updateClassification(
		id: string,
		docType: string,
		year: number | null,
	): Promise<void> {
		await this.db
			.update(documents)
			.set({
				detectedDocType: docType,
				detectedYear: year,
			})
			.where(eq(documents.id, id))
	}
}
