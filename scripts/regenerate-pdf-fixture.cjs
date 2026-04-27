// One-shot generator for the test fixture used by PdfParseClient tests.
// Run from repo root:  node scripts/regenerate-pdf-fixture.cjs
const PDFDocument = require('pdfkit')
const fs = require('node:fs')
const path = require('node:path')

const out = path.join(__dirname, '..', '__tests__', 'fixtures', 'sample.pdf')
fs.mkdirSync(path.dirname(out), { recursive: true })

const doc = new PDFDocument()
const stream = fs.createWriteStream(out)
doc.pipe(stream)
doc.fontSize(14).text('Form 106 sample — gross salary 500000')
doc.end()

stream.on('finish', () => {
	console.log('wrote', out, fs.statSync(out).size, 'bytes')
})
