import { Bot, webhookCallback } from 'grammy'
import { NextResponse } from 'next/server'
import { logger } from '@/lib/shared/telemetry/logger'

const token = process.env.TELEGRAM_BOT_TOKEN

let bot: Bot | undefined

function getBot() {
	if (!token) return undefined
	if (bot) return bot
	bot = new Bot(token)

	bot.command('start', async (ctx) => {
		await ctx.reply('שלום! אני המתכנן הפיננסי שלך 🏦\nשלח לי מסמך (PDF) ואני אחלץ ממנו את הנתונים.')
	})

	bot.on('message:document', async (ctx) => {
		const doc = ctx.message.document
		if (doc.mime_type !== 'application/pdf') {
			await ctx.reply('כרגע אני מקבל רק קבצי PDF. נסה שוב?')
			return
		}
		await ctx.reply(`קיבלתי את ${doc.file_name ?? 'המסמך'}. מעבד... ⏳`)
		logger.info({ tgUserId: ctx.from.id, filename: doc.file_name }, 'TG document received')
	})

	bot.on('message:text', async (ctx) => {
		await ctx.reply('קיבלתי! בקרוב אוכל לענות על שאלות. בינתיים, שלח לי מסמכים 📄')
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
