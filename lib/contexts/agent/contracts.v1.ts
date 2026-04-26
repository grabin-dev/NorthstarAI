export interface IAgentContract {
	chat(input: {
		userId: string
		conversationId: string
		channel: 'web' | 'tg'
		message: string
	}): Promise<ReadableStream>
}
