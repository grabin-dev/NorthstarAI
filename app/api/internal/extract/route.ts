import { NextResponse } from 'next/server'
import { getContainer } from '@/lib/shared/container'
import { logger } from '@/lib/shared/telemetry/logger'

export const maxDuration = 300

export async function POST(req: Request) {
	const secret = req.headers.get('x-internal-secret')
	if (secret !== process.env.INTERNAL_API_SECRET) {
		return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
	}

	const body = await req.json()
	const { kind, payload } = body

	if (kind !== 'extract-document') {
		return NextResponse.json({ error: `unknown job kind: ${kind}` }, { status: 400 })
	}

	const container = getContainer()

	try {
		logger.info({ kind, documentId: payload.documentId }, 'internal-extract:start')
		const result = await container.extractionService.processDocument(
			payload.documentId,
			payload.userId,
			payload.hint,
		)
		logger.info(
			{ documentId: payload.documentId, status: result.status },
			'internal-extract:complete',
		)
		return NextResponse.json({ status: result.status })
	} catch (err) {
		logger.error(
			{
				documentId: payload.documentId,
				error: err instanceof Error ? err.message : String(err),
			},
			'internal-extract:error',
		)
		return NextResponse.json({ error: 'extraction failed' }, { status: 500 })
	}
}
