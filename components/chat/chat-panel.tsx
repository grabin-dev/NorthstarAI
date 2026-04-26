'use client'

import { useChat } from '@ai-sdk/react'
import { Send } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MessageBubble } from '@/components/chat/message-bubble'
import { Button } from '@/components/ui/button'

export function ChatPanel() {
	const { messages, sendMessage, status } = useChat({
		transport: 'sse',
		api: '/api/v1/chat',
	} as any)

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

	// Extract text content from message parts or fallback to content
	function getMessageText(message: (typeof messages)[number]): string {
		if ('content' in message && typeof message.content === 'string') {
			return message.content
		}
		if ('parts' in message && Array.isArray(message.parts)) {
			return message.parts
				.filter((p: any) => p.type === 'text')
				.map((p: any) => p.text)
				.join('')
		}
		return ''
	}

	return (
		<div className="flex h-full flex-col">
			<div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
				{messages.length === 0 && (
					<div className="flex h-full items-center justify-center">
						<p className="text-muted-foreground text-center text-lg" dir="rtl">
							שלום! 👋 אני היועץ הפיננסי שלך.
							<br />
							איך אוכל לעזור לך היום?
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
					placeholder="שאל שאלה על תכנון פיננסי..."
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
