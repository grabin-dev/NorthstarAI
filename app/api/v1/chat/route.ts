import { streamText } from 'ai'
import { NextResponse } from 'next/server'

import { getClerkUserId } from '@/lib/server/auth'
import { getLiteLLMProvider } from '@/lib/shared/clients/llm-ai-sdk'
import { logger } from '@/lib/shared/telemetry/logger'
import { generateTraceId } from '@/lib/shared/telemetry/trace'
import { errorResponse } from '@/lib/shared/types/result'

const SYSTEM_PROMPT = `אתה יועץ פיננסי מקצועי שעוזר למשתמשים לתכנן את עתידם הכלכלי.

כללים:
- השב תמיד בעברית, אלא אם המשתמש פונה בשפה אחרת.
- אל תבצע חישובים מתמטיים בעצמך — הפנה את המשתמש לכלים מתאימים או חשב באמצעות כלים זמינים.
- ציין מקורות כשאתה מסתמך על מידע ספציפי (חוקים, תקנות, שיעורי מס).
- היה כנה כשאינך יודע תשובה — עדיף להודות באי-ידיעה מאשר לתת מידע שגוי.
- אל תספק ייעוץ השקעות ספציפי — הדגש שיש להתייעץ עם יועץ מורשה.
- התמקד בתכנון פיננסי כללי: תקציב, חיסכון, פנסיה, ביטוח ומיסים בישראל.`

export async function POST(req: Request) {
	const requestId = generateTraceId()
	const userId = await getClerkUserId()

	if (!userId) {
		return NextResponse.json(
			errorResponse({ code: 'UNAUTHORIZED', message: 'Authentication required' }, requestId),
			{ status: 401 },
		)
	}

	const { messages } = await req.json()

	const provider = getLiteLLMProvider()
	// Cast to any to bridge @ai-sdk/openai v3 model → ai v4 streamText compatibility
	const model = provider(process.env.LLM_MODEL_PLANNER ?? 'gpt-4o') as any

	logger.info({ userId, requestId, messageCount: messages.length }, 'Chat request received')

	const result = streamText({
		model,
		system: SYSTEM_PROMPT,
		messages,
	})

	return result.toDataStreamResponse()
}
