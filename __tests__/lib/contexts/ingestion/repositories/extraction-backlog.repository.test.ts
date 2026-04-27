import { describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import { getDrizzle } from '@/lib/shared/db/client'
import { extractionBacklog } from '@/lib/contexts/ingestion/db/schema'
import { DrizzleExtractionBacklogRepository } from '@/lib/contexts/ingestion/repositories/extraction-backlog.repository.drizzle'
import { DrizzleDocumentRepository } from '@/lib/contexts/ingestion/repositories/document.repository.drizzle'
import { DrizzleUserRepository } from '@/lib/contexts/identity/repositories/user.repository.drizzle'

const d = process.env.DATABASE_URL ? describe : describe.skip

d('DrizzleExtractionBacklogRepository', () => {
	it('inserts a row with status=reported', async () => {
		const db = getDrizzle(process.env.DATABASE_URL!)
		const userRepo = new DrizzleUserRepository(db)
		const docRepo = new DrizzleDocumentRepository(db)
		const repo = new DrizzleExtractionBacklogRepository(db)

		const u = await userRepo.create({
			clerkUserId: `c_${Date.now()}`,
			email: `t${Date.now()}@e.local`,
		})
		const doc = await docRepo.create({
			userId: u.id,
			sha256: `s_${Date.now()}`,
			blobUrl: 'minio://x',
			mime: 'application/pdf',
			originalFilename: 'x.pdf',
			ingestedVia: 'web',
		})
		const r = await repo.create({
			userId: u.id,
			documentId: doc.id,
			sha256: doc.sha256,
			suggestedFormKey: null,
			classifierOutput: { reason: 'low conf' },
			textExcerptRedacted: 'redacted',
			userDescription: null,
		})
		const [row] = await db
			.select()
			.from(extractionBacklog)
			.where(eq(extractionBacklog.id, r.id))
		expect(row!.status).toBe('reported')
	})
})
