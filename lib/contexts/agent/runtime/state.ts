/**
 * Agent state definition.
 *
 * LangGraph's Annotation API would be used here once @langchain/langgraph is
 * available at runtime.  We keep a plain type that mirrors the shape so the
 * rest of the codebase can depend on it without requiring the library to be
 * resolved at import time.
 */

export type AgentMessage = {
	role: string
	content: string
}

export type AgentStateType = {
	messages: Array<AgentMessage>
	userId: string
	conversationId: string
	channel: string
}

/** Merge helper – appends new messages to existing ones (reducer semantics). */
export function mergeMessages(
	prev: Array<AgentMessage>,
	next: Array<AgentMessage>,
): Array<AgentMessage> {
	return [...prev, ...next]
}

/** Factory that returns a blank initial state. */
export function createInitialState(
	overrides: Partial<AgentStateType> &
		Pick<AgentStateType, 'userId' | 'conversationId' | 'channel'>,
): AgentStateType {
	return {
		messages: [],
		...overrides,
	}
}
