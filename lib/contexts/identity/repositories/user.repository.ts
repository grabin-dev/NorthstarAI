import type { CreateUserInput, User } from '../domain/types'

export interface IUserRepository {
	findByClerkId(clerkUserId: string): Promise<User | null>
	findById(id: string): Promise<User | null>
	create(input: CreateUserInput): Promise<User>
}
