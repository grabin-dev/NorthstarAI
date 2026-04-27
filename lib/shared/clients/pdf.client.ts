export interface IPdfClient {
	extractText(buffer: Buffer): Promise<string>
}

/**
 * Parses PDF byte buffers into plain text using Mozilla's PDF.js (`pdfjs-dist`).
 *
 * Note: pdfjs-dist is dual ESM/CJS but Node-friendly only via the `legacy/build`
 * entry point. We dynamic-import on first use so this module stays inert at
 * import time (next.js cold-start friendly).
 */
export class PdfParseClient implements IPdfClient {
	private mod: typeof import('pdfjs-dist/legacy/build/pdf.mjs') | null = null

	private async load() {
		if (this.mod) return this.mod
		// eslint-disable-next-line @typescript-eslint/consistent-type-imports
		this.mod = await import('pdfjs-dist/legacy/build/pdf.mjs')
		return this.mod
	}

	async extractText(buffer: Buffer): Promise<string> {
		if (!buffer || buffer.length === 0) return ''
		try {
			const pdfjs = await this.load()
			// pdfjs needs a Uint8Array (NOT a Buffer wrapper that may share memory).
			const data = new Uint8Array(buffer)
			const loadingTask = pdfjs.getDocument({
				data,
				// Silence noisy console warnings for missing system fonts in Node.
				disableFontFace: true,
				useSystemFonts: false,
			})
			const doc = await loadingTask.promise
			const parts: string[] = []
			for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
				const page = await doc.getPage(pageNum)
				const tc = await page.getTextContent()
				// tc.items is (TextItem | TextMarkedContent)[]; only TextItem carries `.str`.
				const pageText = tc.items.map((it) => ('str' in it ? it.str : '')).join(' ')
				parts.push(pageText)
			}
			return parts.join('\n')
		} catch {
			return ''
		}
	}
}
