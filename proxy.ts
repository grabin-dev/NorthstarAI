import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { generateTraceId } from '@/lib/shared/telemetry/trace'

const isPublicRoute = createRouteMatcher([
	'/sign-in(.*)',
	'/sign-up(.*)',
	'/api/v1/webhooks/(.*)',
	'/api/v1/cron/(.*)',
	'/api/v1/health',
])

const authBypassActive =
	!!process.env.AUTH_BYPASS_CLERK_USER_ID && process.env.NODE_ENV !== 'production'

export default clerkMiddleware(async (auth, request) => {
	if (!isPublicRoute(request) && !authBypassActive) {
		await auth.protect()
	}

	const response = NextResponse.next()

	response.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload')
	response.headers.set('X-Frame-Options', 'DENY')
	response.headers.set('X-Content-Type-Options', 'nosniff')
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
	response.headers.set('x-request-id', generateTraceId())

	return response
})

export const config = {
	matcher: [
		/*
		 * Match all request paths except:
		 * - _next/static (static files)
		 * - _next/image (image optimization)
		 * - favicon.ico, sitemap.xml, robots.txt (metadata files)
		 */
		'/((?!_next/static|_next/image|favicon\\.ico|sitemap\\.xml|robots\\.txt).*)',
	],
}
