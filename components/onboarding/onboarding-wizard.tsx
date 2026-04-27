'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowRight, ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react'
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import type { OnboardingStep, OnboardingProfile } from '@/lib/contexts/onboarding/types'

type Props = {
	steps: OnboardingStep[]
	locale: string
	jurisdiction: string
	existingProfile?: OnboardingProfile | null
}

/**
 * Build the default answers map from the questionnaire steps.
 * Boolean steps default to false, text to '', select to undefined.
 */
function buildDefaults(
	steps: OnboardingStep[],
	existing?: OnboardingProfile | null,
): Record<string, unknown> {
	const defaults: Record<string, unknown> = {}
	for (const step of steps) {
		if (existing && step.id in existing) {
			defaults[step.id] = (existing as Record<string, unknown>)[step.id]
		} else if (step.type === 'boolean') {
			defaults[step.id] = false
		} else {
			defaults[step.id] = ''
		}
	}
	return defaults
}

export function OnboardingWizard({ steps, locale, jurisdiction, existingProfile }: Props) {
	const t = useTranslations('onboarding')
	const router = useRouter()
	const lang = locale.startsWith('he') ? 'he' : 'en'

	const [answers, setAnswers] = useState<Record<string, unknown>>(
		() => buildDefaults(steps, existingProfile),
	)
	const [currentIndex, setCurrentIndex] = useState(0)
	const [submitting, setSubmitting] = useState(false)

	// Filter steps based on dependsOn logic
	const visibleSteps = steps.filter((step) => {
		if (!step.dependsOn) return true
		return answers[step.dependsOn.field] === step.dependsOn.value
	})

	const currentStep = visibleSteps[currentIndex]
	const isLastStep = currentIndex === visibleSteps.length - 1
	const progressPercent = Math.round(((currentIndex + 1) / visibleSteps.length) * 100)

	const setAnswer = useCallback((id: string, value: unknown) => {
		setAnswers((prev) => ({ ...prev, [id]: value }))
	}, [])

	const goNext = useCallback(() => {
		if (isLastStep) return
		setCurrentIndex((i) => Math.min(i + 1, visibleSteps.length - 1))
	}, [isLastStep, visibleSteps.length])

	const goBack = useCallback(() => {
		setCurrentIndex((i) => Math.max(i - 1, 0))
	}, [])

	const handleSubmit = useCallback(async () => {
		setSubmitting(true)
		try {
			const profile: OnboardingProfile = {
				hasEmployer: Boolean(answers.hasEmployer),
				employerName: answers.employerName as string | undefined,
				hasEquity: Boolean(answers.hasEquity),
				equityBroker: (answers.equityBroker as OnboardingProfile['equityBroker']) || undefined,
				has102Trustee: Boolean(answers.has102Trustee),
				trusteeName: answers.trusteeName as string | undefined,
				hasPension: Boolean(answers.hasPension),
				hasMortgage: Boolean(answers.hasMortgage),
				hasRentalIncome: Boolean(answers.hasRentalIncome),
				hasFreelanceIncome: Boolean(answers.hasFreelanceIncome),
				jurisdiction: jurisdiction as 'IL' | 'US',
			}

			const res = await fetch('/api/v1/onboarding', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(profile),
			})

			if (res.ok) {
				router.refresh()
			}
		} finally {
			setSubmitting(false)
		}
	}, [answers, jurisdiction, router])

	if (!currentStep) return null

	return (
		<div className="mx-auto max-w-lg space-y-6">
			{/* Progress bar */}
			<div className="space-y-2">
				<div className="flex items-center justify-between text-sm text-muted-foreground">
					<span>
						{t('stepOf', { current: currentIndex + 1, total: visibleSteps.length })}
					</span>
					<span>{progressPercent}%</span>
				</div>
				<Progress value={progressPercent} />
			</div>

			{/* Question card */}
			<Card>
				<CardHeader>
					<CardTitle className="text-xl leading-relaxed">
						{currentStep.question[lang] ?? currentStep.question.en}
					</CardTitle>
					{currentIndex === 0 && (
						<CardDescription>{t('wizardIntro')}</CardDescription>
					)}
				</CardHeader>

				<CardContent>
					{currentStep.type === 'boolean' && (
						<div className="flex gap-3">
							<Button
								variant={answers[currentStep.id] === true ? 'default' : 'outline'}
								className="flex-1"
								onClick={() => setAnswer(currentStep.id, true)}
							>
								{t('yes')}
							</Button>
							<Button
								variant={answers[currentStep.id] === false ? 'default' : 'outline'}
								className="flex-1"
								onClick={() => setAnswer(currentStep.id, false)}
							>
								{t('no')}
							</Button>
						</div>
					)}

					{currentStep.type === 'text' && (
						<input
							type="text"
							value={(answers[currentStep.id] as string) ?? ''}
							onChange={(e) => setAnswer(currentStep.id, e.target.value)}
							className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/10"
							placeholder={t('typeHere')}
							dir="auto"
						/>
					)}

					{currentStep.type === 'select' && currentStep.options && (
						<Select
							value={(answers[currentStep.id] as string) ?? ''}
							onValueChange={(val: string) => setAnswer(currentStep.id, val)}
						>
							<SelectTrigger>
								<SelectValue placeholder={t('selectOption')} />
							</SelectTrigger>
							<SelectContent>
								{currentStep.options.map((opt) => (
									<SelectItem key={opt.value} value={opt.value}>
										{opt.label[lang] ?? opt.label.en}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					)}
				</CardContent>

				<CardFooter className="flex justify-between gap-3">
					<Button
						variant="ghost"
						onClick={goBack}
						disabled={currentIndex === 0}
					>
						<ArrowRight className="size-4 rotate-180" />
						{t('back')}
					</Button>

					{isLastStep ? (
						<Button onClick={handleSubmit} disabled={submitting}>
							{submitting ? (
								<Loader2 className="size-4 animate-spin" />
							) : (
								<CheckCircle2 className="size-4" />
							)}
							{t('finish')}
						</Button>
					) : (
						<Button onClick={goNext}>
							{t('next')}
							<ArrowLeft className="size-4 rotate-180" />
						</Button>
					)}
				</CardFooter>
			</Card>
		</div>
	)
}
