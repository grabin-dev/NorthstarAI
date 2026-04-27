import { auth } from '@clerk/nextjs/server'

/**
 * Returns the Clerk user ID for the current request.
 *
 * Dev-only escape hatch: when NODE_ENV !== 'production' AND
 * AUTH_BYPASS_CLERK_USER_ID is set, the helper returns that fixed value
 * without calling Clerk. Lets us drive the app from automated browser
 * tests without going through the Clerk sign-in UI.
 */
export async function getClerkUserId(): Promise<string | null> {
	const bypass = process.env.AUTH_BYPASS_CLERK_USER_ID
	if (bypass && process.env.NODE_ENV !== 'production') {
		console.warn('[auth] AUTH_BYPASS_CLERK_USER_ID active — using', bypass)
		return bypass
	}
	const { userId } = await auth()
	return userId
}
