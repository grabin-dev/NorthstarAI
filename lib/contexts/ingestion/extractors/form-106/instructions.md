# Form 106 — Annual Income Summary Extraction Instructions

## When to Use

This extractor applies to Israeli Form 106 (טופס 106) — the annual employer income summary.

**Signals that a document is Form 106:**

- Header contains "טופס 106" or "106 טופס"
- Contains numbered rows in the range 158–272 (tax authority field codes)
- Document title references "סיכום שנתי" (annual summary) or "אישור ניכויים" (withholdings certificate)
- Employer and employee identification sections at the top

## Step-by-Step Extraction

### 1. Tax Year

Locate the tax year (שנת מס) — typically displayed prominently near the header. Extract as an integer (e.g. 2025).

### 2. Employer Information

- **name**: The employer's legal name (שם המעביד)
- **taxId**: Employer's tax ID / ח.פ. (9-digit number)
- **employeeId**: The employee number at this employer (מספר עובד)

### 3. Personal Information

- **idNumber**: Employee's Israeli ID number (תעודת זהות), 9 digits
- **fullName**: Full name as printed (שם מלא)

### 4. Income Fields

All monetary amounts must be converted to **agorot** (שקל × 100). For example, ₪421,300.00 becomes 42130000.

- **grossSalary**: Total gross salary (שכר ברוטו) — row 158 or the main salary total
- **bonuses**: Bonuses and special payments (בונוסים / מענקים) — if listed separately
- **equityComp102Ordinary**: Equity compensation taxed as ordinary income under section 102 (הכנסה ממניות 102 פירותי)
- **equityComp102Cg**: Equity compensation taxed as capital gains under section 102 (הכנסה ממניות 102 הוני)
- **equityComp3i**: Equity compensation under section 3(ט) (הכנסה ממניות 3ט)
- **otherTaxable**: Any other taxable income not covered above

If a field is not present, use 0.

### 5. Withholdings

- **incomeTax**: Income tax withheld (מס הכנסה שנוכה) — typically row 042/243
- **bituachLeumiEmployee**: National insurance withheld from employee (ביטוח לאומי עובד)
- **masBriut**: Health tax withheld (מס בריאות)

### 6. Pension Contributions

- **employee**: Employee pension contribution (הפרשת עובד לפנסיה)
- **employer**: Employer pension contribution (הפרשת מעביד לפנסיה)
- **pitzuimEmployer**: Employer severance (pitzuim) deposit (הפרשת מעביד לפיצויים)

### 7. Keren Hishtalmut (Optional)

- **employee**: Employee contribution to training fund (הפרשת עובד לקרן השתלמות)
- **employer**: Employer contribution to training fund (הפרשת מעביד לקרן השתלמות)

Omit the entire kerenHishtalmut object if no training fund data is present.

### 8. Credit Points (Optional)

- **creditPoints**: Number of tax credit points (נקודות זיכוי) — a decimal number (e.g. 2.25)

### 9. Source Label Map (Optional)

- **sourceLabelHe**: If the form maps field codes to Hebrew labels, include them as a record of `{ fieldCode: hebrewLabel }` pairs.

## Output Format

Return a single JSON object matching the Form106 schema. Example:

```json
{
  "taxYear": 2025,
  "employer": { "name": "חברה בע\"מ", "taxId": "513456789", "employeeId": "E12345" },
  "personal": { "idNumber": "123456789", "fullName": "ישראל ישראלי" },
  "income": {
    "grossSalary": "42130000",
    "bonuses": "5000000",
    "equityComp102Ordinary": "0",
    "equityComp102Cg": "15000000",
    "equityComp3i": "0",
    "otherTaxable": "0"
  },
  "withholdings": {
    "incomeTax": "8942000",
    "bituachLeumiEmployee": "1200000",
    "masBriut": "500000"
  },
  "pensionContributions": {
    "employee": "2848000",
    "employer": "3200000",
    "pitzuimEmployer": "3500000"
  },
  "kerenHishtalmut": {
    "employee": "1050000",
    "employer": "1575000"
  },
  "creditPoints": 2.25
}
```

**Important:** All monetary values must be strings representing integer agorot amounts. The schema uses `z.coerce.bigint()` and will parse these strings into bigints.

## Edge Cases

- **Scanned PDFs**: The text may contain OCR artifacts. Look for the field codes (158, 042, etc.) to anchor extraction even if labels are garbled.
- **Multiple equity compensation rows**: Some forms split equity into multiple sub-rows. Sum them into the appropriate category (102 ordinary, 102 capital gains, or 3(ט)).
- **Partial-year employment**: The form may cover less than 12 months. Extract amounts as-is — do not annualize.
- **Multiple employers**: Each Form 106 covers a single employer. If the document contains data for multiple employers, extract only the first one and flag it.
- **Missing optional fields**: Omit `kerenHishtalmut` entirely if not present. Set numeric income fields to "0" if not listed.
