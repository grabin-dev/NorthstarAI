'use client'

import { UserButton } from '@clerk/nextjs'
import { Bell, ClipboardCheck, FileText, Landmark, LayoutDashboard, MessageSquare, Receipt, Settings2, Upload } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { AlertBadge } from '@/components/alert-badge'

const navItems = [
	{ key: 'overview', href: '/overview', icon: LayoutDashboard },
	{ key: 'onboarding', href: '/onboarding', icon: ClipboardCheck },
	{ key: 'equity', href: '/equity', icon: Landmark },
	{ key: 'taxes', href: '/taxes', icon: Receipt },
	{ key: 'chat', href: '/chat', icon: MessageSquare },
	{ key: 'upload', href: '/upload', icon: Upload },
	{ key: 'documents', href: '/documents', icon: FileText },
	{ key: 'alerts', href: '/alerts', icon: Bell },
	{ key: 'settings', href: '/settings', icon: Settings2 },
] as const

export function AppShell({ children }: { children: React.ReactNode }) {
	const t = useTranslations()
	const pathname = usePathname()

	return (
		<div className="flex min-h-dvh md:flex-row">
			{/* Desktop side nav */}
			<aside className="sticky top-0 hidden h-dvh w-56 shrink-0 border-e bg-background/95 backdrop-blur md:flex md:flex-col">
				<div className="flex h-14 items-center border-b px-4">
					<h1 className="text-lg font-bold">{t('common.appName')}</h1>
				</div>
				<nav className="flex-1 overflow-y-auto p-2">
					<ul className="space-y-1">
						{navItems.map(({ key, href, icon: Icon }) => {
							const isActive = pathname.startsWith(href)
							return (
								<li key={key}>
									<Link
										href={href}
										className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
											isActive
												? 'bg-accent font-medium text-accent-foreground'
												: 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
										}`}
									>
										<span className="relative">
											<Icon className="h-4 w-4" />
											{key === 'alerts' && <AlertBadge />}
										</span>
										<span>{t(`nav.${key}`)}</span>
									</Link>
								</li>
							)
						})}
					</ul>
				</nav>
				<div className="border-t p-3">
					<UserButton />
				</div>
			</aside>

			{/* Right column: header (mobile only) + main + mobile bottom nav */}
			<div className="flex min-w-0 flex-1 flex-col">
				<header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur md:hidden">
					<div className="flex h-14 items-center justify-between px-4">
						<h1 className="text-lg font-bold">{t('common.appName')}</h1>
						<UserButton />
					</div>
				</header>

				<main className="flex-1 p-4">{children}</main>

				<nav className="sticky bottom-0 z-40 border-t bg-background/95 backdrop-blur md:hidden">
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
										<span className="relative">
											<Icon className="h-5 w-5" />
											{key === 'alerts' && <AlertBadge />}
										</span>
										<span>{t(`nav.${key}`)}</span>
									</Link>
								</li>
							)
						})}
					</ul>
				</nav>
			</div>
		</div>
	)
}
