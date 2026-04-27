import { desc, eq } from 'drizzle-orm'
import type { DrizzleClient } from '@/lib/shared/db/client'
import { extractionVersions } from '../db/schema'
import type {
	CreateExtractionVersionInput,
	ExtractionVersion,
	IExtractionVersionRepository,
} from './extraction-version.repository'

function rowToExtractionVersion(
	row: typeof extractionVersions.$inferSelect,
): ExtractionVersion {
	return {
		id: row.id,
		documentId: row.documentId,
		extractorKey: row.extractorKey,
		extractorVersion: row.extractorVersion,
		modelUsed: row.modelUsed,
		status: row.status as ExtractionVersion['status'],
		rawOutputJson: row.rawOutputJson,
		confidenceScore: row.confidenceScore != null ? Number(row.confidenceScore) : null,
		startedAt: row.startedAt,
		finishedAt: row.finishedAt,
	}
}

export class DrizzleExtractionVersionRepository implements IExtractionVersionRepository {
	constructor(private db: DrizzleClient) {}

	async create(input: CreateExtractionVersionInput): Promise<ExtractionVersion> {
		const rows = await this.db
			.insert(extractionVersions)
			.values({
				documentId: input.documentId,
				extractorKey: input.extractorKey,
				extractorVersion: input.extractorVersion,
				modelUsed: input.modelUsed ?? null,
				status: input.status,
				rawOutputJson: input.rawOutputJson as object,
				confidenceScore: input.confidenceScore != null ? String(input.confidenceScore) : null,
				finishedAt: new Date(),
			})
			.returning()
		const row = rows[0]!

		return rowToExtractionVersion(row)
	}

	async findByDocumentId(documentId: string): Promise<ExtractionVersion[]> {
		const rows = await this.db
			.select()
			.from(extractionVersions)
			.where(eq(extractionVersions.documentId, documentId))
			.orderBy(desc(extractionVersions.startedAt))

		return rows.map(rowToExtractionVersion)
	}
}
