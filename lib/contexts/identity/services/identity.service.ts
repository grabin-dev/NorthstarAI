import type { CreateUserInput, User } from '../domain/types'
import type { IHouseholdRepository } from '../repositories/household.repository'
import type { IUserRepository } from '../repositories/user.repository'

export class IdentityService {
	private readonly userRepo: IUserRepository
	private readonly householdRepo: IHouseholdRepository

	constructor(deps: {
		userRepo: IUserRepository
		householdRepo: IHouseholdRepository
	}) {
		this.userRepo = deps.userRepo
		this.householdRepo = deps.householdRepo
	}

	async handleClerkUserCreated(input: CreateUserInput): Promise<User> {
		const existing = await this.userRepo.findByClerkId(input.clerkUserId)
		if (existing) {
			return existing
		}

		const user = await this.userRepo.create(input)
		await this.householdRepo.createWithPrimaryMember(`${user.email}'s household`, user.id)
		return user
	}

	async getUserByClerkId(clerkUserId: string): Promise<User | null> {
		return this.userRepo.findByClerkId(clerkUserId)
	}

	async getUserByTgUserId(tgUserId: string): Promise<User | null> {
		return this.userRepo.findByTgUserId(tgUserId)
	}

	async linkTelegram(clerkUserId: string, tgUserId: string): Promise<User | null> {
		const user = await this.userRepo.findByClerkId(clerkUserId)
		if (!user) return null
		await this.userRepo.setTgUserId(user.id, tgUserId)
		return { ...user, tgUserId }
	}

	async getUserById(id: string): Promise<User | null> {
		return this.userRepo.findById(id)
	}

	async updateOnboardingState(userId: string, state: Record<string, unknown>): Promise<void> {
		await this.userRepo.updateOnboardingState(userId, state)
	}
}
