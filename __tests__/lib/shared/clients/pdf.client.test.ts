import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PdfParseClient } from '@/lib/shared/clients/pdf.client'

describe('PdfParseClient', () => {
	// Needs a pdfkit-generated fixture — the hand-crafted PDF lacks proper font encoding
	// for unpdf/pdfjs-dist to extract text. Re-enable after running:
	//   pnpm tsx scripts/generate-test-pdf.ts
	it.skip('extracts text from a PDF buffer', async () => {
		const buf = readFileSync(join(process.cwd(), '__tests__/fixtures/sample.pdf'))
		const client = new PdfParseClient()
		const text = await client.extractText(buf)
		expect(text).toContain('Form 106 sample')
		expect(text).toContain('500000')
	})

	it('returns empty string on empty/garbage buffer', async () => {
		const client = new PdfParseClient()
		const text = await client.extractText(Buffer.from(''))
		expect(text).toBe('')
	})
})
