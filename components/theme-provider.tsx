'use client'

import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
} from 'react'

type Theme = 'light' | 'dark' | 'system'
type ResolvedTheme = 'light' | 'dark'

type ThemeContextValue = {
	theme: Theme
	resolvedTheme: ResolvedTheme
	setTheme: (theme: Theme) => void
}

const STORAGE_KEY = 'theme'
const MEDIA_QUERY = '(prefers-color-scheme: dark)'

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

function getSystemTheme(): ResolvedTheme {
	if (typeof window === 'undefined') return 'light'
	return window.matchMedia(MEDIA_QUERY).matches ? 'dark' : 'light'
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
	const [theme, setThemeState] = useState<Theme>(() => {
		if (typeof window === 'undefined') return 'system'
		return (localStorage.getItem(STORAGE_KEY) as Theme) ?? 'system'
	})

	const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme)

	const resolvedTheme = theme === 'system' ? systemTheme : theme

	const setTheme = useCallback((next: Theme) => {
		setThemeState(next)
		try {
			localStorage.setItem(STORAGE_KEY, next)
		} catch {}
	}, [])

	// Apply class to <html>
	useEffect(() => {
		const root = document.documentElement
		root.classList.remove('light', 'dark')
		root.classList.add(resolvedTheme)
	}, [resolvedTheme])

	// Listen for system theme changes
	useEffect(() => {
		const mq = window.matchMedia(MEDIA_QUERY)
		const handler = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? 'dark' : 'light')
		mq.addEventListener('change', handler)
		return () => mq.removeEventListener('change', handler)
	}, [])

	// Listen for cross-tab storage changes
	useEffect(() => {
		const handler = (e: StorageEvent) => {
			if (e.key === STORAGE_KEY && e.newValue) {
				setThemeState(e.newValue as Theme)
			}
		}
		window.addEventListener('storage', handler)
		return () => window.removeEventListener('storage', handler)
	}, [])

	const value = useMemo(
		() => ({ theme, resolvedTheme, setTheme }),
		[theme, resolvedTheme, setTheme],
	)

	return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
	const ctx = useContext(ThemeContext)
	if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
	return ctx
}
