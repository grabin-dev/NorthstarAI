import OpenAI from 'openai'
import type { ILLMClient } from './interfaces'

export class LiteLLMClient implements ILLMClient {
	private readonly openai: OpenAI

	constructor(baseURL: string, apiKey: string) {
		this.openai = new OpenAI({ baseURL, apiKey })
	}

	async chat(params: {
		model: string
		messages: Array<{ role: string; content: string }>
		temperature?: number | undefined
		responseFormat?: unknown
	}): Promise<{
		content: string
		model: string
		tokensIn: number
		tokensOut: number
		costUsdMilli: number
	}> {
		const response = await this.openai.chat.completions.create({
			model: params.model,
			messages: params.messages.map((m) => ({
				role: m.role as 'system' | 'user' | 'assistant',
				content: m.content,
			})),
			...(params.temperature !== undefined && {
				temperature: params.temperature,
			}),
		})

		const choice = response.choices[0]
		const content = choice?.message?.content ?? ''

		// Attempt to read LiteLLM cost header from the response.
		// The OpenAI SDK may not directly expose headers on the response object,
		// so we default to 0 if not available.
		let costUsdMilli = 0
		try {
			const raw = response as unknown as Record<string, unknown>
			if ('_headers' in response && typeof raw._headers === 'object' && raw._headers !== null) {
				const headers = raw._headers as Record<string, string>
				const costStr = headers['x-litellm-response-cost']
				if (costStr) {
					costUsdMilli = Number.parseFloat(costStr) * 1000
				}
			}
		} catch {
			// Ignore — cost will remain 0
		}

		return {
			content,
			model: response.model,
			tokensIn: response.usage?.prompt_tokens ?? 0,
			tokensOut: response.usage?.completion_tokens ?? 0,
			costUsdMilli,
		}
	}
}
