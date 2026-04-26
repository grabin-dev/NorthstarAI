import {
	index,
	integer,
	jsonb,
	numeric,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from 'drizzle-orm/pg-core'
import { users } from '@/lib/contexts/identity/db/schema'

export const documents = pgTable(
	'documents',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id),
		sha256: text('sha256').notNull(),
		blobUrl: text('blob_url').notNull(),
		thumbnailBlobUrl: text('thumbnail_blob_url'),
		mime: text('mime').notNull(),
		originalFilename: text('original_filename').notNull(),
		userFilename: text('user_filename'),
		uploadedAt: timestamp('uploaded_at', { withTimezone: true }).notNull().defaultNow(),
		ingestedVia: text('ingested_via').notNull(),
		detectedDocType: text('detected_doc_type'),
		detectedYear: integer('detected_year'),
		notesMd: text('notes_md'),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
	},
	(t) => [
		uniqueIndex('documents_user_sha256_idx').on(t.userId, t.sha256),
		index('documents_user_uploaded_idx').on(t.userId, t.uploadedAt),
	],
)

export const extractionVersions = pgTable('extraction_versions', {
	id: uuid('id').primaryKey().defaultRandom(),
	documentId: uuid('document_id')
		.notNull()
		.references(() => documents.id),
	extractorKey: text('extractor_key').notNull(),
	extractorVersion: text('extractor_version').notNull(),
	modelUsed: text('model_used'),
	startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
	finishedAt: timestamp('finished_at', { withTimezone: true }),
	status: text('status').notNull(),
	rawOutputJson: jsonb('raw_output_json'),
	confidenceScore: numeric('confidence_score'),
	supersededBy: uuid('superseded_by'),
})

export const documentChunks = pgTable(
	'document_chunks',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		documentId: uuid('document_id')
			.notNull()
			.references(() => documents.id),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id),
		chunkIndex: integer('chunk_index').notNull(),
		chunkText: text('chunk_text').notNull(),
		metadata: jsonb('metadata'),
	},
	(t) => [index('document_chunks_document_idx').on(t.documentId)],
)

export const extractionBacklog = pgTable('extraction_backlog', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id),
	documentId: uuid('document_id')
		.notNull()
		.references(() => documents.id),
	sha256: text('sha256').notNull(),
	status: text('status').notNull().default('reported'),
	suggestedFormKey: text('suggested_form_key'),
	classifierOutput: jsonb('classifier_output'),
	textExcerptRedacted: text('text_excerpt_redacted'),
	userDescription: text('user_description'),
	priority: text('priority').notNull().default('normal'),
	reportedAt: timestamp('reported_at', { withTimezone: true }).notNull().defaultNow(),
})
