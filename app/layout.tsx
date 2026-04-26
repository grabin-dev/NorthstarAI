import type { Metadata } from 'next'
import { Heebo, Inter } from 'next/font/google'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getMessages } from 'next-intl/server'
import { Providers } from '@/components/providers'
import './globals.css'

const heebo = Heebo({
	variable: '--font-heebo',
	subsets: ['hebrew', 'latin'],
})

const inter = Inter({
	variable: '--font-inter',
	subsets: ['latin'],
})

export const metadata: Metadata = {
	title: 'מתכנן פיננסי',
	description: 'כלי לניהול וניתוח מסמכים פיננסיים',
}

export default async function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode
}>) {
	const locale = await getLocale()
	const messages = await getMessages()
	const dir = locale === 'he' ? 'rtl' : 'ltr'

	return (
		<html
			lang={locale}
			dir={dir}
			suppressHydrationWarning
			className={`${heebo.variable} ${inter.variable}`}
		>
			<body className="font-hebrew antialiased min-h-dvh flex flex-col">
				<NextIntlClientProvider messages={messages}>
					<Providers>{children}</Providers>
				</NextIntlClientProvider>
			</body>
		</html>
	)
}
