// One-shot: generate a synthetic Form 106 PDF for E2E smoke testing.
// Run from repo root:  node scripts/gen-fake-106.cjs <output-path>
const PDFDocument = require('pdfkit')
const fs = require('node:fs')

const out = process.argv[2] || '/tmp/fake-106.pdf'
const doc = new PDFDocument()
doc.pipe(fs.createWriteStream(out))
// Hebrew won't render correctly with the default font, but the text is
// embedded in the PDF stream and pdfjs will recover the unicode codepoints.
doc.fontSize(14).text('Form 106 — Annual Income Summary 2025')
doc.moveDown().fontSize(12).text('Employer: NVIDIA Israel')
doc.text('Tax ID: 513456789')
doc.text('Employee ID: E12345')
doc.moveDown().text('Gross salary: 480000 ILS')
doc.text('Bonuses: 50000 ILS')
doc.text('Income tax withheld: 95000 ILS')
doc.text('National insurance employee: 12000 ILS')
doc.text('Health tax: 5000 ILS')
doc.text('Pension employee: 28000 ILS')
doc.text('Pension employer: 32000 ILS')
doc.text('Severance employer: 35000 ILS')
doc.moveDown().text('טופס 106 — שנת מס 2025')
doc.end()
console.log('wrote', out)
