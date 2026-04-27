import { NextResponse } from 'next/server'

import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'
import { rateLimit } from '@/lib/shared/middleware/rate-limit'
import { logger } from '@/lib/shared/telemetry/logger'
import { generateTraceId } from '@/lib/shared/telemetry/trace'
import { errorResponse, okResponse } from '@/lib/shared/types/result'

const MAX_SIZE_BYTES = 25 * 1024 * 1024
const ALLOWED_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])

export async function POST(req: Request) {
	const requestId = generateTraceId()
	const clerkUserId = await getClerkUserId()

	if (!clerkUserId) {
		return NextResponse.json(
			errorResponse({ code: 'UNAUTHORIZED', message: 'Authentication required' }, requestId),
			{ status: 401 },
		)
	}

	const rl = await rateLimit(clerkUserId, 30, '1 m')
	if (!rl.success) {
		const retryAfterMs = Math.max(0, rl.reset - Date.now())
		return NextResponse.json(
			errorResponse(
				{
					code: 'RATE_LIMITED',
					message: 'Too many requests. Please try again later.',
					retry_after_ms: retryAfterMs,
				},
				requestId,
			),
			{
				status: 429,
				headers: {
					'Retry-After': String(Math.ceil(retryAfterMs / 1000)),
					'X-RateLimit-Limit': String(rl.limit),
					'X-RateLimit-Remaining': String(rl.remaining),
					'X-RateLimit-Reset': String(rl.reset),
				},
			},
		)
	}

	let formData: FormData
	try {
		formData = await req.formData()
	} catch {
		return NextResponse.json(
			errorResponse({ code: 'VALIDATION_ERROR', message: 'Invalid form data' }, requestId),
			{ status: 400 },
		)
	}

	const file = formData.get('file')
	const hint = formData.get('hint')

	if (!(file instanceof File)) {
		return NextResponse.json(
			errorResponse(
				{ code: 'VALIDATION_ERROR', message: 'Missing or invalid file field' },
				requestId,
			),
			{ status: 400 },
		)
	}

	if (file.size > MAX_SIZE_BYTES) {
		return NextResponse.json(
			errorResponse(
				{ code: 'VALIDATION_ERROR', message: `File exceeds maximum size of 25 MB` },
				requestId,
			),
			{ status: 400 },
		)
	}

	if (!ALLOWED_MIMES.has(file.type)) {
		return NextResponse.json(
			errorResponse(
				{
					code: 'VALIDATION_ERROR',
					message: `Unsupported file type: ${file.type}. Allowed: pdf, jpeg, png, webp`,
				},
				requestId,
			),
			{ status: 400 },
		)
	}

	const buffer = Buffer.from(await file.arrayBuffer())
	const hashBuffer = await crypto.subtle.digest('SHA-256', buffer)
	const sha256 = Array.from(new Uint8Array(hashBuffer))
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('')

	const hintValue = typeof hint === 'string' ? hint : undefined

	const container = getContainer()

	// Resolve internal user from Clerk ID
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) {
		return NextResponse.json(
			errorResponse({ code: 'NOT_FOUND', message: 'User not found' }, requestId),
			{ status: 404 },
		)
	}

	logger.info(
		{
			userId: user.id,
			requestId,
			filename: file.name,
			size: file.size,
			mime: file.type,
			sha256,
			hint: hintValue,
		},
		'File upload received',
	)

	// Check for duplicate document
	const existingDoc = await container.docRepo.findBySha256(user.id, sha256)
	if (existingDoc) {
		return NextResponse.json(
			errorResponse(
				{ code: 'CONFLICT', message: 'Document with this SHA-256 already exists' },
				requestId,
			),
			{ status: 409 },
		)
	}

	// Upload to blob storage
	const { url: blobUrl } = await container.blob.upload(sha256, buffer, file.type)

	// Create document record in DB
	const doc = await container.docRepo.create({
		userId: user.id,
		sha256,
		blobUrl,
		mime: file.type,
		originalFilename: file.name,
		ingestedVia: 'web',
	})

	// Kick off extraction via job queue
	await container.jobQueue.enqueue({
		kind: 'extract-document',
		payload: { documentId: doc.id, userId: user.id, hint: hintValue },
	})

	return NextResponse.json(
		okResponse(
			{
				id: doc.id,
				sha256: doc.sha256,
				filename: doc.originalFilename,
				size: file.size,
				hint: hintValue,
				uploadedAt: doc.uploadedAt,
			},
			requestId,
		),
		{ status: 201 },
	)
}
