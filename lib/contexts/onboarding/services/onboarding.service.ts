import type { IdentityService } from '@/lib/contexts/identity/services/identity.service'
import type { IDocumentRepository } from '@/lib/contexts/ingestion/repositories/document.repository'
import type { IExpectedFormRepository } from '@/lib/contexts/notification/repositories/expected-form.repository'
import { generateExpectedForms } from '../alerts'
import { computeProgress } from '../progress'
import { computeRequirements } from '../requirements'
import { OnboardingProfileSchema, type OnboardingProfile, type ProgressResult } from '../types'

export class OnboardingService {
	constructor(
		private readonly deps: {
			identityService: IdentityService
			docRepo: IDocumentRepository
			expectedFormRepo: IExpectedFormRepository
		},
	) {}

	/**
	 * Read the current onboarding profile from the user's onboarding_state JSONB.
	 * Returns null if the user has not started onboarding.
	 */
	async getOnboardingState(userId: string): Promise<OnboardingProfile | null> {
		const user = await this.deps.identityService.getUserById(userId)
		if (!user) return null

		const parsed = OnboardingProfileSchema.safeParse(user.onboardingState)
		return parsed.success ? parsed.data : null
	}

	/**
	 * Persist the onboarding profile to the user's onboarding_state JSONB column.
	 */
	async saveOnboardingState(userId: string, profile: OnboardingProfile): Promise<void> {
		await this.deps.identityService.updateOnboardingState(
			userId,
			profile as unknown as Record<string, unknown>,
		)
	}

	/**
	 * Compute progress: which documents are required, which are uploaded, overall %.
	 */
	async getProgress(userId: string): Promise<ProgressResult | null> {
		const profile = await this.getOnboardingState(userId)
		if (!profile) return null

		const requirements = computeRequirements(profile)

		// Find which form keys the user has already uploaded
		const docs = await this.deps.docRepo.findByUserId(userId, { limit: 1000 })
		const uploadedFormKeys = docs
			.map((d) => d.detectedDocType)
			.filter((k): k is string => k != null)

		return computeProgress(requirements, uploadedFormKeys)
	}

	/**
	 * Complete onboarding: save the profile, compute requirements, generate
	 * expected_forms rows for the alerts system.
	 */
	async completeOnboarding(
		userId: string,
		profile: OnboardingProfile,
	): Promise<{ requirements: ReturnType<typeof computeRequirements>; progress: ProgressResult }> {
		// Mark as completed
		const completed: OnboardingProfile = {
			...profile,
			completedAt: new Date().toISOString(),
		}
		await this.saveOnboardingState(userId, completed)

		// Compute personalised requirements
		const requirements = computeRequirements(completed)

		// Generate expected_forms rows (dedup is handled by the repo)
		const expectedForms = generateExpectedForms(userId, requirements)
		for (const ef of expectedForms) {
			const existing = await this.deps.expectedFormRepo.findByUserFormPeriod(
				ef.userId,
				ef.formKey,
				ef.period,
			)
			if (!existing) {
				await this.deps.expectedFormRepo.create({
					userId: ef.userId,
					formKey: ef.formKey,
					dueBy: ef.dueBy,
					period: ef.period,
				})
			}
		}

		// Compute progress
		const docs = await this.deps.docRepo.findByUserId(userId, { limit: 1000 })
		const uploadedFormKeys = docs
			.map((d) => d.detectedDocType)
			.filter((k): k is string => k != null)
		const progress = computeProgress(requirements, uploadedFormKeys)

		return { requirements, progress }
	}
}
