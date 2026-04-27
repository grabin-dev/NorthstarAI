# Trustee Statement — Section 102 Trustee Report Extraction Instructions

## When to Use

This extractor applies to Israeli Section 102 trustee reports. Israeli employees receive these from their equity trustee company (e.g. Altshuler Shaham, IBI) summarizing their equity grants held in trust.

**Signals that a document is a Trustee Statement:**

- Header contains "נאמן" (trustee) or "trustee"
- References to Section 102 (סעיף 102) of the Israeli Income Tax Ordinance
- Trustee company name such as "אלטשולר שחם" (Altshuler Shaham), "IBI", or similar
- Contains a table of equity grants with grant dates, share counts, and tax track information
- Document title references "דוח נאמן" (trustee report) or "אישור נאמנות" (trust confirmation)

## Step-by-Step Extraction

### 1. Tax Year

Locate the tax year (שנת מס) — typically displayed near the header or in the report title. Extract as an integer (e.g. 2025).

### 2. Trustee Name

The name of the trustee company managing the equity trust. Examples:
- "אלטשולר שחם" / "Altshuler Shaham"
- "IBI"
- "מיטב דש" / "Meitav Dash"

Use the name as printed on the document.

### 3. Employer Name

The name of the employer whose equity is held in trust (e.g. "NVIDIA", "NVIDIA Israel Ltd").

### 4. Grants

Extract each row from the grants table:

- **grantId**: A unique identifier for the grant — this may be a grant number, award ID, or internal reference. If no explicit ID is present, construct one from the grant date and instrument (e.g. "2022-03-15-RSU").
- **grantDate**: The date the equity was granted, as ISO date string (e.g. "2022-03-15").
- **instrument**: The type of equity instrument (e.g. "RSU", "ESPP", "Stock Option", "מניה חסומה").
- **sharesGranted**: Total number of shares in this grant — must be a string representing an integer for bigint coercion.
- **sharesVested**: Number of shares that have vested as of the report date — must be a string representing an integer.
- **taxTrack**: The Israeli tax track for this grant:
  - `"102_cg"` — Section 102 capital gains track (הוני)
  - `"102_ordinary"` — Section 102 ordinary income track (פירותי)
  - `"3i"` — Section 3(i) track
- **lockupEndDate**: (Optional) The end date of the lockup period (תקופת חסימה), as ISO date string. This is typically 24 months after the deposit date for 102 capital gains track.

### 5. Multiple Grants

If the statement lists multiple grants (common), extract each as a separate entry in the `grants` array. Each row in the trustee's table typically represents a distinct grant.

## Output Format

Return a single JSON object matching the TrusteeStatement schema. Example:

```json
{
  "taxYear": 2025,
  "trusteeName": "Altshuler Shaham",
  "employerName": "NVIDIA",
  "grants": [
    {
      "grantId": "G-2022-001",
      "grantDate": "2022-03-15",
      "instrument": "RSU",
      "sharesGranted": "400",
      "sharesVested": "300",
      "taxTrack": "102_cg",
      "lockupEndDate": "2024-03-15"
    },
    {
      "grantId": "G-2023-002",
      "grantDate": "2023-06-01",
      "instrument": "RSU",
      "sharesGranted": "200",
      "sharesVested": "50",
      "taxTrack": "102_cg",
      "lockupEndDate": "2025-06-01"
    }
  ]
}
```

**Important:** All share-count values must be strings representing integers. The schema uses `z.coerce.bigint()` and will parse these strings into bigints.

## Edge Cases

- **Hebrew-only documents**: Many trustee statements are entirely in Hebrew. Look for column headers like "מספר מניות" (number of shares), "תאריך הקצאה" (grant date), "מסלול מס" (tax track).
- **Mixed language**: Some trustees use Hebrew headers with English data values. Handle both.
- **Tax track encoding**: The track may appear as "הוני" (capital gains / 102_cg), "פירותי" (ordinary / 102_ordinary), or "3ט" / "3(ט)" (3i). Map accordingly.
- **Missing lockup end date**: Omit the field if not present. Do not guess or calculate it.
- **Unvested shares**: sharesVested may be less than sharesGranted. Extract the values as reported.
- **Grant ID not explicit**: If the document does not include a grant ID column, construct a deterministic one from the grant date and instrument type.
- **Multiple employers**: Each trustee statement typically covers a single employer. If multiple employers appear, extract only the first and flag it.
- **Scanned PDFs**: Look for tabular structure with column headers to anchor extraction even with OCR noise.
