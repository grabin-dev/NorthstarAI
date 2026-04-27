import { Bot, webhookCallback } from 'grammy'
import { NextResponse } from 'next/server'
import { getContainer } from '@/lib/shared/container'
import { logger } from '@/lib/shared/telemetry/logger'
import type { User } from '@/lib/contexts/identity/domain/types'

const token = process.env.TELEGRAM_BOT_TOKEN
const ALLOWED_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])

let bot: Bot | undefined

/**
 * Resolve an internal user from their Telegram user ID.
 * Returns null if the account is not yet linked.
 */
async function resolveUser(tgUserId: number): Promise<User | null> {
	const { identityService } = getContainer()
	return identityService.getUserByTgUserId(String(tgUserId))
}

/**
 * Download a file from the Telegram API and return its Buffer + file name.
 */
async function downloadTelegramFile(
	b: Bot,
	fileId: string,
): Promise<{ buffer: Buffer; fileName: string }> {
	const file = await b.api.getFile(fileId)
	const filePath = file.file_path
	if (!filePath) throw new Error('Telegram returned no file_path')

	const url = `https://api.telegram.org/file/bot${token}/${filePath}`
	const res = await fetch(url)
	if (!res.ok) throw new Error(`Telegram file download failed: ${res.status}`)
	const ab = await res.arrayBuffer()
	return {
		buffer: Buffer.from(ab),
		fileName: filePath.split('/').pop() ?? 'document',
	}
}

/**
 * Read the AI SDK data-stream response and extract the concatenated assistant
 * text. The format emits lines like:
 *   0:"chunk of text"\n
 * for text parts.  We collect those and return the joined string.
 */
async function readDataStreamText(response: Response): Promise<string> {
	const body = response.body
	if (!body) return ''

	const reader = body.getReader()
	const decoder = new TextDecoder()
	const parts: string[] = []

	while (true) {
		const { done, value } = await reader.read()
		if (done) break
		const chunk = decoder.decode(value, { stream: true })
		// Each line is: <type_code>:<json_value>\n
		for (const line of chunk.split('\n')) {
			if (!line) continue
			// Type 0 = text delta in the AI SDK data-stream protocol
			if (line.startsWith('0:')) {
				try {
					const text = JSON.parse(line.slice(2)) as string
					parts.push(text)
				} catch {
					// skip malformed lines
				}
			}
		}
	}

	return parts.join('')
}

function getBot() {
	if (!token) return undefined
	if (bot) return bot
	bot = new Bot(token)

	// ─── /start <clerk_user_id> — link Telegram account ───
	bot.command('start', async (ctx) => {
		const payload = ctx.match?.trim()
		if (!payload) {
			await ctx.reply(
				'שלום! אני המתכנן הפיננסי שלך 🏦\n' +
					'כדי לחבר את חשבון הטלגרם שלך, שלח:\n' +
					'/start <clerk_user_id>',
			)
			return
		}

		const { identityService } = getContainer()
		const linked = await identityService.linkTelegram(payload, String(ctx.from!.id))
		if (!linked) {
			await ctx.reply('❌ לא נמצא משתמש עם הזיהוי הזה. ודא שה-Clerk User ID נכון.')
			return
		}

		await ctx.reply('✅ חשבון הטלגרם חובר בהצלחה! כעת תוכל לשלוח מסמכים ולשאול שאלות.')
	})

	// ─── Document upload (PDF / images) ───
	bot.on(['message:document', 'message:photo'], async (ctx) => {
		const user = await resolveUser(ctx.from!.id)
		if (!user) {
			await ctx.reply(
				'⚠️ חשבון הטלגרם שלך לא מחובר עדיין.\n' +
					'היכנס לאפליקציה וחבר את החשבון, או שלח:\n' +
					'/start <clerk_user_id>',
			)
			return
		}

		let fileId: string
		let mime: string
		let originalName: string

		if (ctx.message.document) {
			const doc = ctx.message.document
			mime = doc.mime_type ?? 'application/octet-stream'
			if (!ALLOWED_MIMES.has(mime)) {
				await ctx.reply('כרגע אני מקבל רק PDF, JPEG, PNG או WebP. נסה שוב?')
				return
			}
			fileId = doc.file_id
			originalName = doc.file_name ?? 'document'
		} else if (ctx.message.photo) {
			// Telegram sends photos as an array of sizes — take the largest
			const photos = ctx.message.photo
			const largest = photos[photos.length - 1]!
			fileId = largest.file_id
			mime = 'image/jpeg'
			originalName = 'photo.jpg'
		} else {
			return
		}

		try {
			const container = getContainer()
			const { buffer, fileName } = await downloadTelegramFile(bot!, fileId)

			// Compute SHA-256
			const hashBuffer = await crypto.subtle.digest('SHA-256', new Uint8Array(buffer))
			const sha256 = Array.from(new Uint8Array(hashBuffer))
				.map((b) => b.toString(16).padStart(2, '0'))
				.join('')

			// Check duplicate
			const existing = await container.docRepo.findBySha256(user.id, sha256)
			if (existing) {
				await ctx.reply('📎 מסמך זהה כבר קיים במערכת.')
				return
			}

			// Upload to blob storage
			const { url: blobUrl } = await container.blob.upload(sha256, buffer, mime)

			// Create document record
			const doc = await container.docRepo.create({
				userId: user.id,
				sha256,
				blobUrl,
				mime,
				originalFilename: originalName || fileName,
				ingestedVia: 'telegram',
			})

			// Enqueue extraction job
			await container.jobQueue.enqueue({
				kind: 'extract-document',
				payload: { documentId: doc.id, userId: user.id },
			})

			logger.info(
				{ userId: user.id, documentId: doc.id, tgUserId: ctx.from!.id, filename: originalName },
				'TG document received and enqueued',
			)

			await ctx.reply('📄 המסמך התקבל, מעבד...')
		} catch (err) {
			logger.error(
				{ err, tgUserId: ctx.from!.id },
				'Failed to process Telegram document upload',
			)
			await ctx.reply('❌ שגיאה בעיבוד המסמך. נסה שוב מאוחר יותר.')
		}
	})

	// ─── Text messages → agent chat ───
	bot.on('message:text', async (ctx) => {
		const user = await resolveUser(ctx.from!.id)
		if (!user) {
			await ctx.reply(
				'⚠️ חשבון הטלגרם שלך לא מחובר עדיין.\n' +
					'היכנס לאפליקציה וחבר את החשבון, או שלח:\n' +
					'/start <clerk_user_id>',
			)
			return
		}

		try {
			const { agentService } = getContainer()

			// Use tg user ID as conversation ID to maintain context
			const conversationId = `tg-${ctx.from!.id}`

			const response = await agentService.chat({
				userId: user.id,
				conversationId,
				channel: 'tg',
				message: ctx.message.text,
				locale: user.locale,
			})

			const text = await readDataStreamText(response)

			if (text.trim()) {
				// Telegram has a 4096 character limit per message
				if (text.length > 4096) {
					for (let i = 0; i < text.length; i += 4096) {
						await ctx.reply(text.slice(i, i + 4096))
					}
				} else {
					await ctx.reply(text)
				}
			} else {
				await ctx.reply('🤔 לא הצלחתי להפיק תשובה. נסה לנסח מחדש.')
			}
		} catch (err) {
			logger.error({ err, tgUserId: ctx.from!.id }, 'Failed to process Telegram text message')
			await ctx.reply('❌ שגיאה בעיבוד ההודעה. נסה שוב מאוחר יותר.')
		}
	})

	return bot
}

export async function POST(req: Request) {
	const b = getBot()
	if (!b) {
		return NextResponse.json({ error: 'Bot not configured' }, { status: 503 })
	}

	try {
		const handler = webhookCallback(b, 'std/http')
		return await handler(req)
	} catch (err) {
		logger.error({ err }, 'Telegram webhook error')
		return NextResponse.json({ ok: true })
	}
}
