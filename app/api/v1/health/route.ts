import { NextResponse } from 'next/server'

export async function GET() {
	return NextResponse.json({
		status: 'ok',
		version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) ?? 'dev',
		timestamp: new Date().toISOString(),
		uptime: process.uptime(),
	})
}
