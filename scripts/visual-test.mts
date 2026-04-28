/**
 * Visual smoke tests using Playwright. Saves screenshots to /tmp/screenshots/.
 * Usage: pnpm tsx scripts/visual-test.mts [test1 test2 ...]
 *        (no args = run all tests)
 */
import { mkdirSync } from 'node:fs'
import { type Browser, type BrowserContext, chromium, type Page } from 'playwright'

const BASE = process.env.BASE_URL ?? 'http://localhost:3000'
const OUT = '/tmp/screenshots'
mkdirSync(OUT, { recursive: true })

type TestFn = (ctx: { browser: Browser; context: BrowserContext; page: Page }) => Promise<{
	notes?: string[]
	screenshots?: string[]
}>

const tests: Record<string, TestFn> = {
	overview_light: async ({ page }) => {
		await page.goto(`${BASE}/overview`, { waitUntil: 'networkidle', timeout: 30000 })
		await page.waitForTimeout(1500)
		const file = `${OUT}/overview-light.png`
		await page.screenshot({ path: file, fullPage: true })
		const text = await page.locator('body').innerText()
		const notes = [
			text.includes('₪621,300') ? 'gross-income visible' : 'MISSING gross income',
			text.includes('17.1%') ? 'effective rate visible' : 'MISSING effective rate',
			text.includes('trustee_statement')
				? 'missing-forms banner visible'
				: 'no missing-forms banner',
			(await page.locator('svg.recharts-surface').count()) > 0
				? 'charts rendered'
				: 'NO charts rendered',
		]
		return { notes, screenshots: [file] }
	},

	overview_dark: async ({ page }) => {
		await page.emulateMedia({ colorScheme: 'dark' })
		await page.goto(`${BASE}/overview`, { waitUntil: 'networkidle', timeout: 30000 })
		await page.evaluate(() => {
			document.documentElement.classList.add('dark')
		})
		await page.waitForTimeout(1000)
		const file = `${OUT}/overview-dark.png`
		await page.screenshot({ path: file, fullPage: true })
		return { screenshots: [file] }
	},

	documents: async ({ page }) => {
		await page.goto(`${BASE}/documents`, { waitUntil: 'networkidle', timeout: 30000 })
		await page.waitForTimeout(1000)
		const file = `${OUT}/documents.png`
		await page.screenshot({ path: file, fullPage: true })
		const docCount = await page.locator('a[href^="/documents/"], li:has-text(".pdf")').count()
		const text = await page.locator('body').innerText()
		const notes = [
			`docs visible: ${docCount}`,
			text.includes('Schwab_Year_End_2025') ? 'schwab doc' : 'MISSING schwab',
			text.includes('NVIDIA') ? 'nvidia doc' : 'MISSING nvidia',
		]

		const search = page.locator('input[placeholder], input[type="search"]').first()
		if ((await search.count()) > 0) {
			await search.fill('106')
			await page.waitForTimeout(500)
			const file2 = `${OUT}/documents-search-106.png`
			await page.screenshot({ path: file2, fullPage: true })
			notes.push(
				`after search 106: ${(await page.locator('body').innerText()).split('NVIDIA').length - 1} NVIDIA hits`,
			)
			await search.fill('')
			await page.waitForTimeout(300)
		}

		return { notes, screenshots: [file] }
	},

	document_detail: async ({ page }) => {
		await page.goto(`${BASE}/documents`, { waitUntil: 'networkidle', timeout: 30000 })
		await page.waitForTimeout(800)
		const link = page.locator('a[href^="/documents/"]').first()
		if ((await link.count()) === 0) {
			return { notes: ['no document links found on /documents'] }
		}
		const href = await link.getAttribute('href')
		await link.click()
		await page.waitForLoadState('networkidle', { timeout: 30000 })
		await page.waitForTimeout(800)
		const file = `${OUT}/document-detail.png`
		await page.screenshot({ path: file, fullPage: true })
		const text = await page.locator('body').innerText()
		return {
			notes: [
				`navigated to ${href}`,
				`page title chars: ${text.length}`,
				text.toLowerCase().includes('event') || text.includes('אירוע') || text.includes('₪')
					? 'has financial events / amounts'
					: 'no financial events visible',
			],
			screenshots: [file],
		}
	},

	equity: async ({ page }) => {
		await page.goto(`${BASE}/equity`, { waitUntil: 'networkidle', timeout: 30000 })
		await page.waitForTimeout(1200)
		const file = `${OUT}/equity.png`
		await page.screenshot({ path: file, fullPage: true })
		const text = await page.locator('body').innerText()
		const notes = [
			text.includes('NVDA-RSU-2022-001') ? 'grant id visible' : 'MISSING grant id',
			text.includes('102_cg') ? 'tax track visible' : 'MISSING tax track',
		]
		return { notes, screenshots: [file] }
	},

	equity_drilldown: async ({ page }) => {
		await page.goto(`${BASE}/equity`, { waitUntil: 'networkidle', timeout: 30000 })
		await page.waitForTimeout(800)
		const link = page.locator('a[href^="/equity/"]').first()
		if ((await link.count()) === 0) {
			return { notes: ['no /equity/<id> links found'] }
		}
		const href = await link.getAttribute('href')
		await link.click()
		await page.waitForLoadState('networkidle', { timeout: 30000 })
		await page.waitForTimeout(1200)
		const file = `${OUT}/equity-detail.png`
		await page.screenshot({ path: file, fullPage: true })
		const text = await page.locator('body').innerText()
		return {
			notes: [
				`drilled to ${href}`,
				text.includes('400') ? 'shares total visible' : 'MISSING shares total',
				text.includes('2027') ? 'lockup date visible' : 'MISSING lockup date',
				(await page.locator('svg.recharts-surface').count()) > 0
					? 'vest chart rendered'
					: 'no vest chart',
			],
			screenshots: [file],
		}
	},

	taxes: async ({ page }) => {
		await page.goto(`${BASE}/taxes`, { waitUntil: 'networkidle', timeout: 30000 })
		await page.waitForTimeout(1200)
		const file = `${OUT}/taxes.png`
		await page.screenshot({ path: file, fullPage: true })
		const text = await page.locator('body').innerText()
		const notes = [
			text.includes('₪621,300') ? 'gross visible' : 'MISSING gross',
			text.includes('17.1%') ? 'effective rate visible' : 'MISSING effective',
			(await page.locator('svg.recharts-surface').count()) >= 2
				? 'waterfall + bracket charts rendered'
				: `only ${await page.locator('svg.recharts-surface').count()} chart(s)`,
		]
		return { notes, screenshots: [file] }
	},

	onboarding: async ({ page }) => {
		await page.goto(`${BASE}/onboarding`, { waitUntil: 'networkidle', timeout: 30000 })
		await page.waitForTimeout(1500)
		const file = `${OUT}/onboarding.png`
		await page.screenshot({ path: file, fullPage: true })
		const text = await page.locator('body').innerText()
		return {
			notes: [`onboarding page chars: ${text.length}`],
			screenshots: [file],
		}
	},

	alerts: async ({ page }) => {
		await page.goto(`${BASE}/alerts`, { waitUntil: 'networkidle', timeout: 30000 })
		await page.waitForTimeout(1000)
		const file = `${OUT}/alerts.png`
		await page.screenshot({ path: file, fullPage: true })
		return { screenshots: [file] }
	},

	settings: async ({ page }) => {
		await page.goto(`${BASE}/settings`, { waitUntil: 'networkidle', timeout: 30000 })
		await page.waitForTimeout(1000)
		const file = `${OUT}/settings.png`
		await page.screenshot({ path: file, fullPage: true })
		return { screenshots: [file] }
	},

	chat: async ({ page }) => {
		await page.goto(`${BASE}/chat`, { waitUntil: 'networkidle', timeout: 30000 })
		await page.waitForTimeout(1500)
		const file = `${OUT}/chat-empty.png`
		await page.screenshot({ path: file, fullPage: true })
		return { screenshots: [file] }
	},

	chat_with_response: async ({ page }) => {
		await page.goto(`${BASE}/chat`, { waitUntil: 'networkidle', timeout: 30000 })
		await page.waitForTimeout(1000)
		const input = page.locator('form input:not([type="hidden"]), textarea').first()
		if ((await input.count()) === 0) {
			return { notes: ['no chat input found'] }
		}
		await input.fill('מה היה השכר ברוטו שלי ב-2025?')
		const sendBtn = page
			.locator('button[type="submit"], button:has-text("שלח"), button:has-text("Send")')
			.first()
		if ((await sendBtn.count()) > 0) {
			await sendBtn.click()
		} else {
			await input.press('Enter')
		}
		await page.waitForTimeout(8000)
		const file = `${OUT}/chat-with-response.png`
		await page.screenshot({ path: file, fullPage: true })
		const text = await page.locator('body').innerText()
		return {
			notes: [
				text.includes('421,300') || text.includes('421300')
					? 'response contains gross salary number'
					: 'response missing salary number',
			],
			screenshots: [file],
		}
	},

	documents_filter_form106: async ({ page }) => {
		await page.goto(`${BASE}/documents?formType=form_106`, {
			waitUntil: 'networkidle',
			timeout: 30000,
		})
		await page.waitForTimeout(800)
		const file = `${OUT}/documents-filter-form106.png`
		await page.screenshot({ path: file, fullPage: true })
		const text = await page.locator('body').innerText()
		const schwabHits = (text.match(/Schwab_Year_End/g) ?? []).length
		const nvidiaHits = (text.match(/NVIDIA\.pdf/g) ?? []).length
		return {
			notes: [`schwab visible: ${schwabHits}`, `nvidia visible: ${nvidiaHits}`],
			screenshots: [file],
		}
	},

	documents_filter_telegram: async ({ page }) => {
		await page.goto(`${BASE}/documents?source=telegram`, {
			waitUntil: 'networkidle',
			timeout: 30000,
		})
		await page.waitForTimeout(800)
		const file = `${OUT}/documents-filter-telegram.png`
		await page.screenshot({ path: file, fullPage: true })
		const text = await page.locator('body').innerText()
		const schwabHits = (text.match(/Schwab_Year_End/g) ?? []).length
		const nvidiaHits = (text.match(/NVIDIA\.pdf/g) ?? []).length
		return {
			notes: [`schwab visible: ${schwabHits}`, `nvidia visible: ${nvidiaHits}`],
			screenshots: [file],
		}
	},

	documents_grouped: async ({ page }) => {
		await page.goto(`${BASE}/documents?groupBy=year`, {
			waitUntil: 'networkidle',
			timeout: 30000,
		})
		await page.waitForTimeout(800)
		const file = `${OUT}/documents-grouped.png`
		await page.screenshot({ path: file, fullPage: true })
		const text = await page.locator('body').innerText()
		return {
			notes: [
				text.includes('2024') ? 'year 2024 group' : 'no 2024 group',
				text.includes('2025') ? 'year 2025 group' : 'no 2025 group',
			],
			screenshots: [file],
		}
	},

	onboarding_default: async ({ page }) => {
		await page.goto(`${BASE}/onboarding`, { waitUntil: 'networkidle', timeout: 30000 })
		await page.waitForTimeout(1500)
		const file = `${OUT}/onboarding-step1.png`
		await page.screenshot({ path: file, fullPage: true })
		const text = await page.locator('body').innerText()
		return {
			notes: [`onboarding chars: ${text.length}`],
			screenshots: [file],
		}
	},

	alerts_detail: async ({ page }) => {
		await page.goto(`${BASE}/alerts`, { waitUntil: 'networkidle', timeout: 30000 })
		await page.waitForTimeout(1200)
		const file = `${OUT}/alerts-detail.png`
		await page.screenshot({ path: file, fullPage: true })
		const text = await page.locator('body').innerText()
		const alertCount = await page
			.locator('article, [data-testid="alert"], [role="listitem"]')
			.count()
		return {
			notes: [`alerts page chars: ${text.length}`, `alert items: ${alertCount}`],
			screenshots: [file],
		}
	},

	settings_detail: async ({ page }) => {
		await page.goto(`${BASE}/settings`, { waitUntil: 'networkidle', timeout: 30000 })
		await page.waitForTimeout(1500)
		const file = `${OUT}/settings-detail.png`
		await page.screenshot({ path: file, fullPage: true })
		const text = await page.locator('body').innerText()
		return {
			notes: [`settings chars: ${text.length}`],
			screenshots: [file],
		}
	},

	rtl_audit: async ({ page }) => {
		await page.goto(`${BASE}/overview`, { waitUntil: 'networkidle', timeout: 30000 })
		await page.waitForTimeout(800)
		const htmlDir = await page.locator('html').getAttribute('dir')
		const sidebarRect = await page.locator('aside, nav').first().boundingBox()
		const viewportWidth = page.viewportSize()?.width ?? 1440
		const sidebarOnRight = sidebarRect
			? sidebarRect.x + sidebarRect.width / 2 > viewportWidth / 2
			: false
		const chartLtr =
			(await page.locator('svg.recharts-surface').first().getAttribute('dir')) ?? 'inherit'
		return {
			notes: [
				`<html dir>: ${htmlDir}`,
				`sidebar on right: ${sidebarOnRight}`,
				`chart svg dir: ${chartLtr}`,
			],
		}
	},
}

async function runTest(name: string, fn: TestFn, browser: Browser): Promise<void> {
	const context = await browser.newContext({
		viewport: { width: 1440, height: 900 },
		locale: 'he-IL',
	})
	const consoleErrors: string[] = []
	const pageErrors: string[] = []
	const page = await context.newPage()
	page.on('console', (m) => {
		if (m.type() === 'error') consoleErrors.push(m.text())
	})
	page.on('pageerror', (err) => {
		pageErrors.push(String(err))
	})

	console.log(`\n=== ${name} ===`)
	try {
		const r = await fn({ browser, context, page })
		const ok = !pageErrors.length
		console.log(`status: ${ok ? 'PASS' : 'FAIL'}`)
		for (const n of r.notes ?? []) console.log(`  - ${n}`)
		for (const s of r.screenshots ?? []) console.log(`  📸 ${s}`)
		if (consoleErrors.length) {
			console.log(`  console errors (${consoleErrors.length}):`)
			for (const e of consoleErrors.slice(0, 3)) console.log(`    ! ${e.slice(0, 200)}`)
		}
		if (pageErrors.length) {
			console.log(`  page errors (${pageErrors.length}):`)
			for (const e of pageErrors.slice(0, 3)) console.log(`    ✘ ${e.slice(0, 200)}`)
		}
	} catch (err) {
		console.log(`status: ERROR — ${String(err).slice(0, 300)}`)
		const file = `${OUT}/${name}-error.png`
		try {
			await page.screenshot({ path: file, fullPage: true })
			console.log(`  📸 ${file}`)
		} catch {}
	}
	await context.close()
}

async function main() {
	const filter = process.argv.slice(2)
	const toRun = filter.length ? filter : Object.keys(tests)
	const browser = await chromium.launch({ args: ['--no-sandbox'] })
	for (const name of toRun) {
		const fn = tests[name]
		if (!fn) {
			console.log(`unknown test: ${name}`)
			continue
		}
		await runTest(name, fn, browser)
	}
	await browser.close()
}

main().catch((e) => {
	console.error(e)
	process.exit(1)
})
