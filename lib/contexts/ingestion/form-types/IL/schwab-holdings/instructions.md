# Schwab Holdings — Year-End Equity Summary Extraction Instructions

## When to Use

This extractor applies to Schwab broker year-end equity summary statements. Israeli employees at US companies (e.g. NVIDIA) receive these from Charles Schwab as part of their equity compensation plan.

**Signals that a document is a Schwab Holdings statement:**

- Header contains "Charles Schwab" or the Schwab logo
- References to "Equity Award" or "Stock Plan"
- Contains a table of stock holdings with symbols, shares, cost basis, and market value
- Account number visible (typically starts with a letter or series of digits)
- Statement date near year end (December 31)

## Step-by-Step Extraction

### 1. As-Of Date

Locate the statement date — typically displayed near the header as "As of December 31, YYYY" or similar. Extract as an ISO date string (e.g. "2025-12-31").

### 2. Tax Year

Derive from the as-of date. For a statement dated 2025-12-31, the tax year is 2025.

### 3. Account Number

The Schwab brokerage account number — found near the top of the statement (e.g. "Account: XXXX-1234").

### 4. Broker

The broker name. Typically "Charles Schwab". Use the exact name as printed on the document.

### 5. Holdings

Extract each row from the holdings/positions table:

- **symbol**: The stock ticker symbol (e.g. "NVDA")
- **shares**: Number of shares held — convert to integer (whole shares). Must be a string representing an integer for bigint coercion.
- **costBasisUsdMinor**: Total cost basis in **US cents** (USD amount x 100). For example, $15,230.50 becomes "1523050".
- **marketValueUsdMinor**: Total market value in **US cents**. For example, $89,100.00 becomes "8910000".
- **grantDate**: (Optional) The original grant date if shown, as ISO date string (e.g. "2022-03-15")
- **vestDate**: (Optional) The vest date if shown, as ISO date string
- **taxTrack**: (Optional) The Israeli tax track for this lot:
  - `"102_cg"` — Section 102 capital gains track
  - `"102_ordinary"` — Section 102 ordinary income track
  - `"3i"` — Section 3(i) track
  - `"unknown"` — If track is not determinable from the document

If the statement groups lots by grant/vest date, extract each lot as a separate holding entry.

### 6. Total Market Value

- **totalMarketValueUsdMinor**: The total portfolio market value in **US cents**. This should match the sum of all individual holding market values.

## Output Format

Return a single JSON object matching the SchwabHoldings schema. Example:

```json
{
  "asOfDate": "2025-12-31",
  "taxYear": 2025,
  "accountNumber": "XXXX-1234",
  "broker": "Charles Schwab",
  "holdings": [
    {
      "symbol": "NVDA",
      "shares": "150",
      "costBasisUsdMinor": "1523050",
      "marketValueUsdMinor": "8910000",
      "grantDate": "2022-03-15",
      "vestDate": "2023-03-15",
      "taxTrack": "102_cg"
    },
    {
      "symbol": "NVDA",
      "shares": "75",
      "costBasisUsdMinor": "980000",
      "marketValueUsdMinor": "4455000",
      "grantDate": "2023-06-01",
      "vestDate": "2024-06-01",
      "taxTrack": "102_ordinary"
    }
  ],
  "totalMarketValueUsdMinor": "13365000"
}
```

**Important:** All monetary and share-count values must be strings representing integers. The schema uses `z.coerce.bigint()` and will parse these strings into bigints.

## Edge Cases

- **Multiple symbols**: Some employees hold shares in more than one company (e.g. from a previous employer). Extract all symbols.
- **Fractional shares**: Round down to the nearest whole share and note the discrepancy if material.
- **Missing tax track**: If the document does not indicate the Israeli tax track, use `"unknown"`.
- **Missing grant/vest dates**: Omit these fields entirely if not present in the document.
- **Multiple accounts**: If the document covers multiple accounts, extract only the first account and flag it.
- **Currency**: All monetary amounts must be in USD cents, even if the document shows other currencies alongside. Convert only if the primary amounts are in USD.
- **Scanned PDFs**: Look for tabular structure with column headers like "Symbol", "Shares", "Cost Basis", "Market Value" to anchor extraction even with OCR noise.
