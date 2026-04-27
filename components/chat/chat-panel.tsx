'use client'

import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport } from 'ai'
import { Send } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MessageBubble } from '@/components/chat/message-bubble'
import { Button } from '@/components/ui/button'

export function ChatPanel() {
	const t = useTranslations('chat')
	// AI SDK v5: pass an explicit transport instead of {api, transport:'sse'}.
	// Memoised so React doesn't recreate it on every render.
	const transport = useMemo(() => new DefaultChatTransport({ api: '/api/v1/chat' }), [])
	const { messages, sendMessage, status } = useChat({ transport })

	const [input, setInput] = useState('')
	const scrollRef = useRef<HTMLDivElement>(null)
	const isLoading = status === 'streaming' || status === 'submitted'

	const messageCount = messages.length
	useEffect(() => {
		if (messageCount > 0 && scrollRef.current) {
			scrollRef.current.scrollTop = scrollRef.current.scrollHeight
		}
	}, [messageCount])

	function handleSubmit(e: React.FormEvent) {
		e.preventDefault()
		const trimmed = input.trim()
		if (!trimmed || isLoading) return
		sendMessage({ text: trimmed })
		setInput('')
	}

	// Extract displayable content from message parts.
	// AI SDK v5 messages have a `parts` array of typed parts (text, tool-*, ...).
	// Concatenate text parts; if none, fall back to a compact tool-call summary
	// so the bubble isn't empty when the agent's last action was a tool call.
	function getMessageText(message: (typeof messages)[number]): string {
		if ('content' in message && typeof message.content === 'string') {
			return message.content
		}
		if ('parts' in message && Array.isArray(message.parts)) {
			const text = message.parts
				.filter((p: any) => p.type === 'text')
				.map((p: any) => p.text ?? '')
				.join('')
			if (text.trim()) return text
			// Tool-only fallback. Tool parts in v5 carry `type: "tool-<name>"` plus
			// state ("input-streaming" / "input-available" / "output-available")
			// and an `output` field once the tool has run.
			const toolSummaries = message.parts
				.filter((p: any) => typeof p.type === 'string' && p.type.startsWith('tool-'))
				.map((p: any) => {
					const name = String(p.type).replace(/^tool-/, '')
					const out =
						p.output !== undefined
							? typeof p.output === 'string'
								? p.output
								: JSON.stringify(p.output)
							: ''
					return out ? `🛠️ ${name}: ${out.slice(0, 200)}` : `🛠️ ${name}…`
				})
			if (toolSummaries.length > 0) return toolSummaries.join('\n')
		}
		return ''
	}

	return (
		<div className="flex h-full flex-col">
			<div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
				{messages.length === 0 && (
					<div className="flex h-full items-center justify-center">
						<p className="text-muted-foreground text-center text-lg" dir="auto">
							{t('greetingLine1')}
							<br />
							{t('greetingLine2')}
						</p>
					</div>
				)}

				{messages.map((message) => (
					<MessageBubble
						key={message.id}
						role={message.role as 'user' | 'assistant'}
						content={getMessageText(message)}
					/>
				))}
			</div>

			<form onSubmit={handleSubmit} className="border-t p-4 flex items-center gap-2">
				<input
					dir="auto"
					value={input}
					onChange={(e) => setInput(e.target.value)}
					placeholder={t('inputPlaceholder')}
					className="flex-1 rounded-lg border bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/50"
					disabled={isLoading}
				/>
				<Button type="submit" size="icon" disabled={isLoading || !input.trim()}>
					<Send className="size-4" />
				</Button>
			</form>
		</div>
	)
}
