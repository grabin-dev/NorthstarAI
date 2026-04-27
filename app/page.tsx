import { redirect } from 'next/navigation'

import { getClerkUserId } from '@/lib/server/auth'

export default async function Home() {
	const userId = await getClerkUserId()

	if (userId) {
		redirect('/overview')
	}

	redirect('/sign-in')
}
