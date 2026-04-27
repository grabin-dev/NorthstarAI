export interface IConversationRepository {
	findOrCreate(
		userId: string,
		channel: 'web' | 'tg',
	): Promise<{ id: string }>

	addMessage(
		conversationId: string,
		role: 'user' | 'assistant',
		content: string,
	): Promise<{ id: string }>

	getRecentMessages(
		conversationId: string,
		limit?: number,
	): Promise<Array<{ role: string; content: string }>>
}
