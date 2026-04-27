import { cn } from '@/lib/utils'

type MessageBubbleProps = {
	role: 'user' | 'assistant'
	content: string
}

export function MessageBubble({ role, content }: MessageBubbleProps) {
	const isUser = role === 'user'

	return (
		<div className={cn('flex w-full', isUser ? 'justify-start' : 'justify-end')}>
			<div
				data-role={role}
				dir="auto"
				className={cn(
					'max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap',
					isUser ? 'bg-muted text-muted-foreground' : 'bg-primary text-primary-foreground',
				)}
			>
				{content}
			</div>
		</div>
	)
}
