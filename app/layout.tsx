import type { Metadata } from 'next'
import { Heebo, Inter } from 'next/font/google'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getMessages, getTranslations } from 'next-intl/server'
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

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations('common')
	return {
		title: t('appName'),
		description: t('appDescription'),
	}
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
			<head>
				<script
					dangerouslySetInnerHTML={{
						__html: `(function(){try{var d=document.documentElement,c=d.classList;c.remove('light','dark');var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme:dark)').matches)){c.add('dark')}else{c.add('light')}}catch(e){}})()`,
					}}
				/>
			</head>
			<body className="font-hebrew antialiased min-h-dvh flex flex-col">
				<NextIntlClientProvider messages={messages}>
					<Providers>{children}</Providers>
				</NextIntlClientProvider>
			</body>
		</html>
	)
}
