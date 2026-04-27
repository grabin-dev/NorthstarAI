import type { CreateUserInput, User } from '../domain/types'

export interface IUserRepository {
	findByClerkId(clerkUserId: string): Promise<User | null>
	findByTgUserId(tgUserId: string): Promise<User | null>
	findById(id: string): Promise<User | null>
	create(input: CreateUserInput): Promise<User>
	setTgUserId(userId: string, tgUserId: string): Promise<void>
	updateOnboardingState(userId: string, state: Record<string, unknown>): Promise<void>
}
