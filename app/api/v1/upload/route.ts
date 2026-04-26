import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'

import { logger } from '@/lib/shared/telemetry/logger'
import { generateTraceId } from '@/lib/shared/telemetry/trace'
import { errorResponse, okResponse } from '@/lib/shared/types/result'

const MAX_SIZE_BYTES = 25 * 1024 * 1024
const ALLOWED_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])

export async function POST(req: Request) {
	const requestId = generateTraceId()
	const { userId } = await auth()

	if (!userId) {
		return NextResponse.json(
			errorResponse({ code: 'UNAUTHORIZED', message: 'Authentication required' }, requestId),
			{ status: 401 },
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

	const buffer = await file.arrayBuffer()
	const hashBuffer = await crypto.subtle.digest('SHA-256', buffer)
	const sha256 = Array.from(new Uint8Array(hashBuffer))
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('')

	const hintValue = typeof hint === 'string' ? hint : undefined

	logger.info(
		{
			userId,
			requestId,
			filename: file.name,
			size: file.size,
			mime: file.type,
			sha256,
			hint: hintValue,
		},
		'File upload received',
	)

	// TODO: wire to blob storage + ingestion service

	return NextResponse.json(
		okResponse(
			{
				sha256,
				filename: file.name,
				size: file.size,
				hint: hintValue,
			},
			requestId,
		),
		{ status: 201 },
	)
}
