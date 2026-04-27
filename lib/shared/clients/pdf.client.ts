export interface IPdfClient {
	extractText(buffer: Buffer): Promise<string>
}

/**
 * Parses PDF byte buffers into plain text using `unpdf` — a Node-friendly
 * wrapper around Mozilla's PDF.js with the browser-globals polyfills baked in
 * (raw pdfjs-dist 5.x throws ReferenceError on `DOMMatrix` in Node).
 *
 * Dynamic-imports on first use so the (heavy) PDF runtime stays out of any
 * cold-start path that doesn't actually parse PDFs.
 */
export class PdfParseClient implements IPdfClient {
	private mod: typeof import('unpdf') | null = null

	private async load() {
		if (this.mod) return this.mod
		// Polyfill Promise.try for Node < 24. pdfjs-dist 5.x (under unpdf) uses
		// Promise.try internally; without this, jobs fail with "Promise.try is
		// not a function" on Node 22 (which runs in our devcontainer).
		const P = Promise as unknown as { try?: <T>(fn: () => T | PromiseLike<T>) => Promise<T> }
		if (typeof P.try !== 'function') {
			P.try = <T>(fn: () => T | PromiseLike<T>) =>
				new Promise<T>((resolve) => {
					resolve(fn())
				})
		}
		this.mod = await import('unpdf')
		return this.mod
	}

	async extractText(buffer: Buffer): Promise<string> {
		if (!buffer || buffer.length === 0) return ''
		try {
			const { extractText } = await this.load()
			const data = new Uint8Array(buffer)
			const { text } = await extractText(data, { mergePages: true })
			return typeof text === 'string' ? text : (text as string[]).join('\n')
		} catch {
			return ''
		}
	}
}
