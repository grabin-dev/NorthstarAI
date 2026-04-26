import {
	boolean,
	date,
	jsonb,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from 'drizzle-orm/pg-core'

export const users = pgTable(
	'users',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		clerkUserId: text('clerk_user_id').unique().notNull(),
		email: text('email').unique().notNull(),
		tgUserId: text('tg_user_id').unique(),
		locale: text('locale').notNull().default('he-IL'),
		jurisdiction: text('jurisdiction').notNull().default('IL'),
		role: text('role').notNull().default('user'),
		onboardingState: jsonb('onboarding_state').notNull().default({}),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
	},
)

export const households = pgTable('households', {
	id: uuid('id').primaryKey().defaultRandom(),
	name: text('name').notNull(),
	defaultCurrency: text('default_currency').notNull().default('ILS'),
	defaultJurisdiction: text('default_jurisdiction').notNull().default('IL'),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const householdMembers = pgTable('household_members', {
	id: uuid('id').primaryKey().defaultRandom(),
	householdId: uuid('household_id')
		.notNull()
		.references(() => households.id),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id),
	role: text('role').notNull().default('primary'),
	dataSharingPolicy: jsonb('data_sharing_policy'),
	joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
	invitedByUserId: uuid('invited_by_user_id'),
	inviteAcceptedAt: timestamp('invite_accepted_at', { withTimezone: true }),
})

export const personalProfiles = pgTable('personal_profiles', {
	userId: uuid('user_id')
		.primaryKey()
		.references(() => users.id),
	fullNameHe: text('full_name_he').notNull().default(''),
	fullNameEn: text('full_name_en').notNull().default(''),
	idNumberEncrypted: text('id_number_encrypted'),
	birthDate: date('birth_date'),
	residency: text('residency').notNull().default('IL'),
	maritalStatus: text('marital_status').notNull().default('single'),
	marriageDate: date('marriage_date'),
	spouseUserId: uuid('spouse_user_id'),
	soleEarner: boolean('sole_earner').notNull().default(false),
	newImmigrantDate: date('new_immigrant_date'),
	militaryVeteran: boolean('military_veteran').notNull().default(false),
	disabilityStatus: text('disability_status'),
	singleParent: boolean('single_parent').notNull().default(false),
})

export const dependents = pgTable('dependents', {
	id: uuid('id').primaryKey().defaultRandom(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id),
	firstName: text('first_name').notNull(),
	birthDate: date('birth_date'),
	hasDisability: boolean('has_disability').notNull().default(false),
	livesWithUser: boolean('lives_with_user').notNull().default(true),
})
