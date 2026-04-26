import { z } from 'zod'

export const ErrorCodeSchema = z.enum([
	'VALIDATION_ERROR',
	'UNAUTHORIZED',
	'FORBIDDEN',
	'NOT_FOUND',
	'CONFLICT',
	'RATE_LIMITED',
	'UPSTREAM_UNAVAILABLE',
	'EXTRACTION_FAILED',
	'INTERNAL',
])
export type ErrorCode = z.infer<typeof ErrorCodeSchema>

export type ApiError = {
	code: ErrorCode
	message: string
	details?: unknown
	retry_after_ms?: number
}

export type ApiResponse<T> = {
	data: T | null
	error: ApiError | null
	metadata: {
		request_id: string
		timestamp: string
		version: string
	}
}

export function okResponse<T>(data: T, requestId: string): ApiResponse<T> {
	return {
		data,
		error: null,
		metadata: {
			request_id: requestId,
			timestamp: new Date().toISOString(),
			version: '1.0',
		},
	}
}

export function errorResponse(error: ApiError, requestId: string): ApiResponse<never> {
	return {
		data: null,
		error,
		metadata: {
			request_id: requestId,
			timestamp: new Date().toISOString(),
			version: '1.0',
		},
	}
}
