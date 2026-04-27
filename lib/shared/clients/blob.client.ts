import type { IBlobClient } from './interfaces'

export class VercelBlobClient implements IBlobClient {
	async upload(key: string, data: Buffer, contentType: string): Promise<{ url: string }> {
		const { put } = await import('@vercel/blob')
		const blob = await put(key, data, {
			access: 'public',
			contentType,
		})
		return { url: blob.url }
	}

	async download(key: string): Promise<Buffer> {
		const url = `${process.env.BLOB_READ_BASE_URL ?? ''}/${key}`
		const res = await fetch(url)
		if (!res.ok) throw new Error(`blob fetch failed: ${res.status}`)
		const ab = await res.arrayBuffer()
		return Buffer.from(ab)
	}

	async getSignedUrl(key: string, _expiresInSecs?: number | undefined): Promise<string> {
		// Vercel Blob public URLs are directly accessible, no signing needed
		const { head } = await import('@vercel/blob')
		const blob = await head(key)
		return blob.url
	}

	async delete(key: string): Promise<void> {
		const { del } = await import('@vercel/blob')
		await del(key)
	}
}

export class S3CompatBlobClient implements IBlobClient {
	private readonly endpoint: string
	private readonly accessKeyId: string
	private readonly secretAccessKey: string
	private readonly bucket: string

	constructor(opts: {
		endpoint: string
		accessKeyId: string
		secretAccessKey: string
		bucket: string
	}) {
		this.endpoint = opts.endpoint
		this.accessKeyId = opts.accessKeyId
		this.secretAccessKey = opts.secretAccessKey
		this.bucket = opts.bucket
	}

	private async getClient() {
		const { S3Client } = await import('@aws-sdk/client-s3')
		return new S3Client({
			endpoint: this.endpoint,
			region: 'auto',
			credentials: {
				accessKeyId: this.accessKeyId,
				secretAccessKey: this.secretAccessKey,
			},
			forcePathStyle: true,
		})
	}

	async upload(key: string, data: Buffer, contentType: string): Promise<{ url: string }> {
		const { PutObjectCommand } = await import('@aws-sdk/client-s3')
		const client = await this.getClient()
		await client.send(
			new PutObjectCommand({
				Bucket: this.bucket,
				Key: key,
				Body: data,
				ContentType: contentType,
			}),
		)
		return { url: `${this.endpoint}/${this.bucket}/${key}` }
	}

	async download(key: string): Promise<Buffer> {
		const { GetObjectCommand } = await import('@aws-sdk/client-s3')
		const client = await this.getClient()
		const res = await client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }))
		if (!res.Body) return Buffer.alloc(0)
		const chunks: Buffer[] = []
		for await (const chunk of res.Body as AsyncIterable<Buffer>) chunks.push(chunk)
		return Buffer.concat(chunks)
	}

	async getSignedUrl(key: string, expiresInSecs?: number | undefined): Promise<string> {
		const { GetObjectCommand } = await import('@aws-sdk/client-s3')
		const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner')
		const client = await this.getClient()
		const command = new GetObjectCommand({
			Bucket: this.bucket,
			Key: key,
		})
		return getSignedUrl(client, command, {
			expiresIn: expiresInSecs ?? 3600,
		})
	}

	async delete(key: string): Promise<void> {
		const { DeleteObjectCommand } = await import('@aws-sdk/client-s3')
		const client = await this.getClient()
		await client.send(
			new DeleteObjectCommand({
				Bucket: this.bucket,
				Key: key,
			}),
		)
	}
}
