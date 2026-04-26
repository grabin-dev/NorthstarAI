'use client'

import { ClerkProvider } from '@clerk/nextjs'
import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from 'sonner'

export function Providers({ children }: { children: React.ReactNode }) {
	return (
		<ClerkProvider>
			<ThemeProvider>
				{children}
				<Toaster dir="rtl" position="top-center" richColors />
			</ThemeProvider>
		</ClerkProvider>
	)
}
