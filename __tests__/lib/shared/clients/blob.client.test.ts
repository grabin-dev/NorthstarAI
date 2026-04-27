import { describe, expect, it } from 'vitest'
import { S3CompatBlobClient } from '@/lib/shared/clients/blob.client'

describe('S3CompatBlobClient.download', () => {
	;(process.env.S3_ENDPOINT ? it : it.skip)(
		'round-trips a buffer through Minio',
		async () => {
			const c = new S3CompatBlobClient({
				endpoint: process.env.S3_ENDPOINT ?? 'http://localhost:9000',
				accessKeyId: process.env.S3_ACCESS_KEY_ID ?? 'minioadmin',
				secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? 'minioadmin',
				bucket: process.env.S3_BUCKET ?? 'finance',
			})
			const key = `test/${Date.now()}.bin`
			const body = Buffer.from('hello world')
			await c.upload(key, body, 'application/octet-stream')
			const got = await c.download(key)
			expect(got.equals(body)).toBe(true)
		},
	)
})
