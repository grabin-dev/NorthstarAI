import { createOpenAI } from '@ai-sdk/openai'
import { getEnv } from '@/lib/shared/env'

export function getLiteLLMProvider() {
	const env = getEnv()
	return createOpenAI({
		baseURL: env.LITELLM_BASE_URL,
		apiKey: env.LITELLM_API_KEY,
	})
}
