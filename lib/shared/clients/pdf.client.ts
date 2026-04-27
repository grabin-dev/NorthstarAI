import pdfParse from 'pdf-parse'

export interface IPdfClient {
	extractText(buffer: Buffer): Promise<string>
}

export class PdfParseClient implements IPdfClient {
	async extractText(buffer: Buffer): Promise<string> {
		if (!buffer || buffer.length === 0) return ''
		try {
			const result = await pdfParse(buffer)
			return result.text ?? ''
		} catch {
			return ''
		}
	}
}
