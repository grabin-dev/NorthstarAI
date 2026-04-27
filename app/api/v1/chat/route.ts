import { NextResponse } from 'next/server'
import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'
import { generateTraceId } from '@/lib/shared/telemetry/trace'
import { errorResponse } from '@/lib/shared/types/result'

export async function POST(req: Request) {
	const requestId = generateTraceId()
	const userId = await getClerkUserId()
	if (!userId) {
		return NextResponse.json(
			errorResponse({ code: 'UNAUTHORIZED', message: 'Authentication required' }, requestId),
			{ status: 401 },
		)
	}
	const { messages } = await req.json()
	const last = messages?.[messages.length - 1]
	const message =
		typeof last?.content === 'string'
			? last.content
			: (last?.parts
					?.map((p: any) => (p.type === 'text' ? p.text : ''))
					.join('') ?? '')

	const container = getContainer()
	const internal = await container.identityService.getUserByClerkId(userId)
	if (!internal) {
		return NextResponse.json(
			errorResponse({ code: 'NOT_FOUND', message: 'User not found' }, requestId),
			{ status: 404 },
		)
	}
	return container.agentService.chat({
		userId: internal.id,
		conversationId: 'web',
		channel: 'web',
		message,
		locale: internal.locale,
	})
}
