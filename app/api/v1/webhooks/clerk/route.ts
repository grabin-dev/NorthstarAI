import type { WebhookEvent } from '@clerk/nextjs/server'
import { headers } from 'next/headers'
import { Webhook } from 'svix'
import { getContainer } from '@/lib/shared/container'
import { logger } from '@/lib/shared/telemetry/logger'

export async function POST(req: Request) {
	const CLERK_WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET
	if (!CLERK_WEBHOOK_SECRET) {
		throw new Error('Missing CLERK_WEBHOOK_SECRET environment variable')
	}

	const headerPayload = await headers()
	const svixId = headerPayload.get('svix-id')
	const svixTimestamp = headerPayload.get('svix-timestamp')
	const svixSignature = headerPayload.get('svix-signature')

	if (!svixId || !svixTimestamp || !svixSignature) {
		return new Response('Missing svix headers', { status: 400 })
	}

	const body = await req.text()

	const wh = new Webhook(CLERK_WEBHOOK_SECRET)
	let event: WebhookEvent

	try {
		event = wh.verify(body, {
			'svix-id': svixId,
			'svix-timestamp': svixTimestamp,
			'svix-signature': svixSignature,
		}) as WebhookEvent
	} catch (err) {
		logger.error({ err }, 'Clerk webhook signature verification failed')
		return new Response('Invalid signature', { status: 400 })
	}

	if (event.type === 'user.created') {
		const { id, email_addresses, unsafe_metadata } = event.data
		const primaryEmail = email_addresses?.[0]?.email_address

		if (!primaryEmail) {
			logger.warn({ clerkUserId: id }, 'user.created event missing email')
			return Response.json({ received: true })
		}

		logger.info(
			{ clerkUserId: id, email: primaryEmail, eventType: event.type },
			'Clerk user.created event received',
		)

		const container = getContainer()
		const locale = typeof unsafe_metadata?.locale === 'string'
			? unsafe_metadata.locale
			: undefined
		const jurisdiction = typeof unsafe_metadata?.jurisdiction === 'string'
			? (unsafe_metadata.jurisdiction as 'IL' | 'US' | 'UK' | 'CA')
			: undefined

		await container.identityService.handleClerkUserCreated({
			clerkUserId: id,
			email: primaryEmail,
			...(locale !== undefined ? { locale } : {}),
			...(jurisdiction !== undefined ? { jurisdiction } : {}),
		})
	}

	return Response.json({ received: true })
}
