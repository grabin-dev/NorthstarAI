/**
 * Direct-drive the extraction pipeline against a real PDF and the real LLM.
 *
 * Usage:
 *   pnpm tsx scripts/probe-extraction.ts <path-to-pdf>
 *
 * Skips DB and HTTP entirely. Constructs the LLM client + classifier + form-106
 * extractor in-process, runs them against the PDF text, and prints every step
 * so we can see exactly what the model returned.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { config as dotenvConfig } from 'dotenv'

// Mirror Next.js precedence: .env.local overrides .env
dotenvConfig({ path: resolve(process.cwd(), '.env') })
dotenvConfig({ path: resolve(process.cwd(), '.env.local'), override: true })

import { Form106Extractor } from '@/lib/contexts/ingestion/extractors/form-106/extractor'
import { getExtractorHints, registerExtractor } from '@/lib/contexts/ingestion/extractors/registry'
import { ClassificationService } from '@/lib/contexts/ingestion/services/classification.service'
import { LiteLLMClient } from '@/lib/shared/clients/llm.client'
import { PdfParseClient } from '@/lib/shared/clients/pdf.client'

async function main() {
	const pdfPath = process.argv[2]
	if (!pdfPath) {
		console.error('usage: pnpm tsx scripts/probe-extraction.ts <pdf>')
		process.exit(1)
	}

	const baseURL = process.env.LITELLM_BASE_URL
	const apiKey = process.env.LITELLM_API_KEY
	if (!baseURL || !apiKey) {
		console.error('missing LITELLM_BASE_URL or LITELLM_API_KEY in env')
		process.exit(1)
	}

	console.log('=== STEP 1: parse PDF ===')
	const pdf = new PdfParseClient()
	const buf = readFileSync(resolve(pdfPath))
	const text = await pdf.extractText(buf)
	console.log(`extracted ${text.length} chars; first 500:\n${text.slice(0, 500)}`)
	console.log()

	console.log('=== STEP 2: classify ===')
	const llm = new LiteLLMClient(baseURL, apiKey)
	const extractor = new Form106Extractor(llm)
	registerExtractor(extractor)
	const classifier = new ClassificationService(llm, getExtractorHints())
	const cls = await classifier.classify({
		documentId: 'probe',
		excerpt: text.slice(0, 3000),
		filename: pdfPath.split('/').pop() ?? 'probe.pdf',
		userId: 'probe',
	})
	console.log('classifier output:', cls)
	console.log()

	if (cls.extractorKey !== 'form_106' || cls.confidence < 0.7) {
		console.log('classifier did NOT return form_106 with ≥0.7 confidence; stopping here')
		console.log('(this is the path that would create an extraction_backlog row)')
		return
	}

	console.log('=== STEP 3: extract ===')
	const result = await extractor.extract({
		documentId: 'probe',
		userId: 'probe',
		text,
		blobUrl: 'probe://local',
		filename: pdfPath.split('/').pop() ?? 'probe.pdf',
		mime: 'application/pdf',
	})
	console.log('extractor result.status:', result.status)
	if (result.status === 'failed') {
		console.log('reason:', result.reason)
	} else if (result.status === 'needs_review') {
		console.log('reason:', result.reason)
		console.log('partial data:', JSON.stringify(result.data, null, 2).slice(0, 1500))
	} else {
		console.log('confidence:', result.confidence)
		console.log(
			'data:',
			JSON.stringify(result.data, (_k, v) => (typeof v === 'bigint' ? v.toString() : v), 2).slice(
				0,
				1500,
			),
		)
	}
}

main().catch((err) => {
	console.error('PROBE ERROR:', err)
	process.exit(1)
})
