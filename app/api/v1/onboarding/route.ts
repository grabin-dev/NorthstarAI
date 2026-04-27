import { NextResponse } from 'next/server'
import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'
import { generateTraceId } from '@/lib/shared/telemetry/trace'
import { errorResponse, okResponse } from '@/lib/shared/types/result'
import { OnboardingProfileSchema } from '@/lib/contexts/onboarding/types'
import { getQuestionnaireSteps } from '@/lib/contexts/onboarding/questionnaire'

/**
 * GET /api/v1/onboarding
 *
 * Returns the current onboarding state, questionnaire steps, and progress.
 */
export async function GET() {
	const requestId = generateTraceId()
	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) {
		return NextResponse.json(
			errorResponse({ code: 'UNAUTHORIZED', message: 'Authentication required' }, requestId),
			{ status: 401 },
		)
	}

	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) {
		return NextResponse.json(
			errorResponse({ code: 'NOT_FOUND', message: 'User not found' }, requestId),
			{ status: 404 },
		)
	}

	const profile = await container.onboardingService.getOnboardingState(user.id)
	const progress = await container.onboardingService.getProgress(user.id)
	const steps = getQuestionnaireSteps()

	return NextResponse.json(
		okResponse({ profile, progress, steps }, requestId),
	)
}

/**
 * POST /api/v1/onboarding
 *
 * Saves questionnaire answers, computes requirements, generates expected_forms.
 * Body: OnboardingProfile (validated via Zod)
 */
export async function POST(req: Request) {
	const requestId = generateTraceId()
	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) {
		return NextResponse.json(
			errorResponse({ code: 'UNAUTHORIZED', message: 'Authentication required' }, requestId),
			{ status: 401 },
		)
	}

	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) {
		return NextResponse.json(
			errorResponse({ code: 'NOT_FOUND', message: 'User not found' }, requestId),
			{ status: 404 },
		)
	}

	let body: unknown
	try {
		body = await req.json()
	} catch {
		return NextResponse.json(
			errorResponse({ code: 'VALIDATION_ERROR', message: 'Invalid JSON body' }, requestId),
			{ status: 400 },
		)
	}

	const parsed = OnboardingProfileSchema.safeParse(body)
	if (!parsed.success) {
		return NextResponse.json(
			errorResponse(
				{
					code: 'VALIDATION_ERROR',
					message: 'Invalid onboarding profile',
					details: parsed.error.flatten(),
				},
				requestId,
			),
			{ status: 400 },
		)
	}

	const { requirements, progress } = await container.onboardingService.completeOnboarding(
		user.id,
		parsed.data,
	)

	return NextResponse.json(
		okResponse({ profile: parsed.data, requirements, progress }, requestId),
	)
}
