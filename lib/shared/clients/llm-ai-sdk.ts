import { createOpenAI } from '@ai-sdk/openai'
import { getEnv } from '@/lib/shared/env'

/**
 * NVIDIA NIM endpoints validate that every message's `content` is at least one
 * character long, even on assistant messages that only carry `tool_calls`
 * (where the OpenAI spec allows null/empty content). To stay compatible with
 * both NIM and stricter providers, we rewrite outbound chat-completion
 * requests so any empty/null content becomes a single space.
 */
function patchEmptyMessageContent(body: unknown): unknown {
	if (!body || typeof body !== 'object') return body
	const obj = body as Record<string, unknown>
	const messages = obj.messages
	if (!Array.isArray(messages)) return body
	for (const m of messages) {
		if (!m || typeof m !== 'object') continue
		const msg = m as Record<string, unknown>
		const c = msg.content
		if (c === null || c === undefined || c === '') {
			msg.content = ' '
		} else if (Array.isArray(c) && c.length === 0) {
			msg.content = ' '
		}
	}
	return body
}

const patchingFetch: typeof fetch = async (input, init) => {
	if (init?.body && typeof init.body === 'string') {
		try {
			const parsed = JSON.parse(init.body) as unknown
			const patched = patchEmptyMessageContent(parsed)
			return fetch(input, { ...init, body: JSON.stringify(patched) })
		} catch {
			// Fall through with the original body if parsing fails.
		}
	}
	return fetch(input, init)
}

export function getLiteLLMProvider() {
	const env = getEnv()
	return createOpenAI({
		baseURL: env.LITELLM_BASE_URL,
		apiKey: env.LITELLM_API_KEY,
		fetch: patchingFetch,
	})
}
