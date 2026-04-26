'use client'

import { UserButton } from '@clerk/nextjs'
import { FileText, LayoutDashboard, MessageSquare, Settings, Upload } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'

const navItems = [
	{ key: 'overview', href: '/overview', icon: LayoutDashboard },
	{ key: 'chat', href: '/chat', icon: MessageSquare },
	{ key: 'upload', href: '/upload', icon: Upload },
	{ key: 'documents', href: '/documents', icon: FileText },
	{ key: 'settings', href: '/settings', icon: Settings },
] as const

export function AppShell({ children }: { children: React.ReactNode }) {
	const t = useTranslations()
	const pathname = usePathname()

	return (
		<div className="flex min-h-dvh flex-col">
			{/* Header */}
			<header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
				<div className="flex h-14 items-center justify-between px-4">
					<h1 className="text-lg font-bold">{t('common.appName')}</h1>
					<UserButton />
				</div>
			</header>

			{/* Main content */}
			<main className="flex-1 p-4">{children}</main>

			{/* Mobile bottom nav */}
			<nav className="sticky bottom-0 z-40 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 md:hidden">
				<ul className="flex items-center justify-around">
					{navItems.map(({ key, href, icon: Icon }) => {
						const isActive = pathname.startsWith(href)
						return (
							<li key={key}>
								<Link
									href={href}
									className={`flex flex-col items-center gap-0.5 px-2 py-2 text-xs transition-colors ${
										isActive
											? 'text-primary font-medium'
											: 'text-muted-foreground hover:text-foreground'
									}`}
								>
									<Icon className="h-5 w-5" />
									<span>{t(`nav.${key}`)}</span>
								</Link>
							</li>
						)
					})}
				</ul>
			</nav>
		</div>
	)
}
