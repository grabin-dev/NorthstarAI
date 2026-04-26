import type { User } from './domain/types'

export interface IIdentityContract {
	getUserByClerkId(clerkUserId: string): Promise<User | null>
	handleClerkUserCreated(input: { clerkUserId: string; email: string }): Promise<User>
}
