import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import type { CreateUserInput, Household, User } from '@/lib/contexts/identity/domain/types'
import type { IHouseholdRepository } from '@/lib/contexts/identity/repositories/household.repository'
import type { IUserRepository } from '@/lib/contexts/identity/repositories/user.repository'
import { IdentityService } from '@/lib/contexts/identity/services/identity.service'

class FakeUserRepository implements IUserRepository {
	private users: User[] = []

	async findByClerkId(clerkUserId: string): Promise<User | null> {
		return this.users.find((u) => u.clerkUserId === clerkUserId) ?? null
	}

	async findByTgUserId(tgUserId: string): Promise<User | null> {
		return this.users.find((u) => u.tgUserId === tgUserId) ?? null
	}

	async findById(id: string): Promise<User | null> {
		return this.users.find((u) => u.id === id) ?? null
	}

	async create(input: CreateUserInput): Promise<User> {
		const user: User = {
			id: randomUUID(),
			clerkUserId: input.clerkUserId,
			email: input.email,
			tgUserId: null,
			locale: input.locale ?? 'he-IL',
			jurisdiction: input.jurisdiction ?? 'IL',
			role: 'user',
			onboardingState: {},
			createdAt: new Date(),
			deletedAt: null,
		}
		this.users.push(user)
		return user
	}

	async setTgUserId(userId: string, tgUserId: string): Promise<void> {
		const user = this.users.find((u) => u.id === userId)
		if (user) user.tgUserId = tgUserId
	}

	async updateOnboardingState(userId: string, state: Record<string, unknown>): Promise<void> {
		const user = this.users.find((u) => u.id === userId)
		if (user) user.onboardingState = state
	}
}

class FakeHouseholdRepository implements IHouseholdRepository {
	readonly households: Household[] = []

	async createWithPrimaryMember(name: string, _userId: string): Promise<Household> {
		const household: Household = {
			id: randomUUID(),
			name,
			defaultCurrency: 'ILS',
			defaultJurisdiction: 'IL',
			createdAt: new Date(),
		}
		this.households.push(household)
		return household
	}
}

describe('IdentityService', () => {
	it('creates a user + household from Clerk webhook', async () => {
		const userRepo = new FakeUserRepository()
		const householdRepo = new FakeHouseholdRepository()
		const service = new IdentityService({ userRepo, householdRepo })

		const user = await service.handleClerkUserCreated({
			clerkUserId: 'clerk_abc123',
			email: 'test@example.com',
		})

		expect(user.clerkUserId).toBe('clerk_abc123')
		expect(user.email).toBe('test@example.com')
		expect(user.locale).toBe('he-IL')
		expect(user.jurisdiction).toBe('IL')
		expect(user.role).toBe('user')
		expect(user.id).toBeDefined()
		expect(householdRepo.households).toHaveLength(1)
		expect(householdRepo.households[0]?.name).toBe("test@example.com's household")
	})

	it('is idempotent — returns existing user if already created', async () => {
		const userRepo = new FakeUserRepository()
		const householdRepo = new FakeHouseholdRepository()
		const service = new IdentityService({ userRepo, householdRepo })

		const input: CreateUserInput = {
			clerkUserId: 'clerk_xyz789',
			email: 'dup@example.com',
		}

		const first = await service.handleClerkUserCreated(input)
		const second = await service.handleClerkUserCreated(input)

		expect(first.id).toBe(second.id)
		expect(householdRepo.households).toHaveLength(1)
	})
})
