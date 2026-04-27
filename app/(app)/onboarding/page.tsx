import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { getClerkUserId } from '@/lib/server/auth'
import { getContainer } from '@/lib/shared/container'
import { getQuestionnaireSteps } from '@/lib/contexts/onboarding/questionnaire'
import { computeRequirements } from '@/lib/contexts/onboarding/requirements'
import { OnboardingWizard } from '@/components/onboarding/onboarding-wizard'
import { DocumentChecklist } from '@/components/onboarding/document-checklist'

export default async function OnboardingPage() {
	const t = await getTranslations('onboarding')
	const clerkUserId = await getClerkUserId()
	if (!clerkUserId) redirect('/sign-in')

	const container = getContainer()
	const user = await container.identityService.getUserByClerkId(clerkUserId)
	if (!user) redirect('/sign-in')

	const profile = await container.onboardingService.getOnboardingState(user.id)
	const steps = getQuestionnaireSteps()

	// If onboarding is completed, show the document checklist
	if (profile?.completedAt) {
		const progress = await container.onboardingService.getProgress(user.id)
		if (!progress) redirect('/overview')

		return (
			<div className="mx-auto max-w-2xl space-y-6">
				<div>
					<h2 className="text-2xl font-bold">{t('checklistTitle')}</h2>
					<p className="mt-1 text-muted-foreground">{t('checklistSubtitle')}</p>
				</div>
				<DocumentChecklist progress={progress} locale={user.locale} />
			</div>
		)
	}

	// Otherwise, show the questionnaire wizard
	return (
		<div className="mx-auto max-w-2xl space-y-6">
			<div className="text-center">
				<h2 className="text-2xl font-bold">{t('title')}</h2>
				<p className="mt-2 text-muted-foreground">{t('subtitle')}</p>
			</div>
			<OnboardingWizard
				steps={steps}
				locale={user.locale}
				jurisdiction={user.jurisdiction}
			/>
		</div>
	)
}
