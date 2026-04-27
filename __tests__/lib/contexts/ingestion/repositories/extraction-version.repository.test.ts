import { describe, expect, it } from 'vitest'
import { getDrizzle } from '@/lib/shared/db/client'
import { DrizzleExtractionVersionRepository } from '@/lib/contexts/ingestion/repositories/extraction-version.repository.drizzle'
import { DrizzleDocumentRepository } from '@/lib/contexts/ingestion/repositories/document.repository.drizzle'
import { DrizzleUserRepository } from '@/lib/contexts/identity/repositories/user.repository.drizzle'

const d = process.env.DATABASE_URL ? describe : describe.skip

d('DrizzleExtractionVersionRepository', () => {
	it('creates an extraction_versions row tied to a document', async () => {
		const db = getDrizzle(process.env.DATABASE_URL!)
		const userRepo = new DrizzleUserRepository(db)
		const docRepo = new DrizzleDocumentRepository(db)
		const repo = new DrizzleExtractionVersionRepository(db)

		const u = await userRepo.create({
			clerkUserId: `clerk_test_${Date.now()}`,
			email: `t${Date.now()}@dev.local`,
		})
		const doc = await docRepo.create({
			userId: u.id,
			sha256: `sha_${Date.now()}`,
			blobUrl: 'minio://x',
			mime: 'application/pdf',
			originalFilename: 'x.pdf',
			ingestedVia: 'web',
		})

		const v = await repo.create({
			documentId: doc.id,
			extractorKey: 'form_106',
			extractorVersion: '1',
			modelUsed: 'test',
			status: 'ok',
			rawOutputJson: { hello: 'world' },
			confidenceScore: 0.9,
		})

		expect(v.id).toBeDefined()
		expect(v.documentId).toBe(doc.id)
		expect(v.status).toBe('ok')
	})
})
