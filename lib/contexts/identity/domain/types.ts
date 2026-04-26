import { z } from 'zod'

export const JurisdictionSchema = z.enum(['IL', 'US', 'UK', 'CA'])
export type Jurisdiction = z.infer<typeof JurisdictionSchema>

export const UserRoleSchema = z.enum(['user', 'admin'])
export type UserRole = z.infer<typeof UserRoleSchema>

export const MaritalStatusSchema = z.enum([
	'single',
	'married',
	'divorced',
	'widowed',
	'partnered',
])

export const HouseholdRoleSchema = z.enum(['primary', 'spouse', 'dependent_viewer'])

export type User = {
	id: string
	clerkUserId: string
	email: string
	tgUserId: string | null
	locale: string
	jurisdiction: Jurisdiction
	role: UserRole
	onboardingState: Record<string, unknown>
	createdAt: Date
	deletedAt: Date | null
}

export type CreateUserInput = {
	clerkUserId: string
	email: string
	locale?: string | undefined
	jurisdiction?: Jurisdiction | undefined
}

export type Household = {
	id: string
	name: string
	defaultCurrency: string
	defaultJurisdiction: Jurisdiction
	createdAt: Date
}
