import type { DocumentRequirement, OnboardingProfile } from './types'

/**
 * Given a completed onboarding profile, compute which documents the user
 * needs to collect. Requirements vary by jurisdiction and personal situation.
 *
 * This is the "smart checklist" -- the core value of the onboarding flow.
 * A real CFP would ask about your situation and then hand you a personalised
 * list of documents to bring. That is exactly what this function does.
 */
export function computeRequirements(profile: OnboardingProfile): DocumentRequirement[] {
	if (profile.jurisdiction === 'IL') {
		return computeILRequirements(profile)
	}
	// US and other jurisdictions can be added here in the future
	return computeILRequirements(profile)
}

function computeILRequirements(profile: OnboardingProfile): DocumentRequirement[] {
	const requirements: DocumentRequirement[] = []

	// Everyone in Israel who has an employer needs Form 106
	if (profile.hasEmployer) {
		requirements.push({
			formKey: 'form_106',
			displayName: {
				he: 'טופס 106 - אישור שנתי על הכנסה וניכויים',
				en: 'Form 106 - Annual income & deduction certificate',
			},
			priority: 'required',
			howToGet: {
				he: 'הטופס מונפק על ידי המעסיק. בדרך כלל ניתן להוריד אותו מפורטל כוח האדם של החברה, או לבקש ממחלקת השכר. הטופס מתפרסם בדרך כלל עד סוף מרץ.',
				en: 'Issued by your employer. Usually downloadable from your company HR portal, or request it from payroll. Typically available by end of March.',
			},
			typicalAvailability: 'March each year',
			annualDeadline: '04-30',
		})
	}

	// Equity holders need broker statements
	if (profile.hasEquity) {
		if (profile.equityBroker === 'schwab') {
			requirements.push({
				formKey: 'schwab_holdings',
				displayName: {
					he: 'דוח אחזקות שוואב',
					en: 'Schwab holdings statement',
				},
				priority: 'required',
				howToGet: {
					he: 'התחבר לחשבון שוואב שלך באתר schwab.com. עבור אל Accounts > Statements > Year-End Summary. הורד את דוח סוף השנה.',
					en: 'Log into your Schwab account at schwab.com. Go to Accounts > Statements > Year-End Summary. Download the year-end report.',
				},
				websiteUrl: 'https://www.schwab.com',
				typicalAvailability: 'February each year',
				annualDeadline: '04-30',
			})
		} else if (profile.equityBroker === 'etrade') {
			requirements.push({
				formKey: 'etrade_holdings',
				displayName: {
					he: 'דוח אחזקות E*Trade',
					en: 'E*Trade holdings statement',
				},
				priority: 'required',
				howToGet: {
					he: 'התחבר לחשבון E*Trade שלך. עבור אל Accounts > Documents > Tax Documents. הורד את דוח הפעילות השנתי.',
					en: 'Log into your E*Trade account. Go to Accounts > Documents > Tax Documents. Download the annual activity report.',
				},
				websiteUrl: 'https://www.etrade.com',
				typicalAvailability: 'February each year',
				annualDeadline: '04-30',
			})
		} else if (profile.equityBroker === 'fidelity') {
			requirements.push({
				formKey: 'fidelity_holdings',
				displayName: {
					he: 'דוח אחזקות פידליטי',
					en: 'Fidelity holdings statement',
				},
				priority: 'required',
				howToGet: {
					he: 'התחבר לחשבון פידליטי שלך באתר netbenefits.com. עבור אל Statements. הורד את דוח סוף השנה.',
					en: 'Log into your Fidelity account at netbenefits.com. Go to Statements. Download the year-end report.',
				},
				websiteUrl: 'https://www.netbenefits.com',
				typicalAvailability: 'February each year',
				annualDeadline: '04-30',
			})
		} else {
			requirements.push({
				formKey: 'equity_holdings',
				displayName: {
					he: 'דוח אחזקות מניות',
					en: 'Equity holdings statement',
				},
				priority: 'required',
				howToGet: {
					he: 'התחבר לחשבון הברוקר שלך והורד את דוח סוף השנה או דוח האחזקות השנתי.',
					en: 'Log into your brokerage account and download the year-end or annual holdings report.',
				},
				typicalAvailability: 'February each year',
				annualDeadline: '04-30',
			})
		}
	}

	// Section 102 trustee statement
	if (profile.has102Trustee) {
		requirements.push({
			formKey: 'trustee_statement',
			displayName: {
				he: 'דוח נאמן סעיף 102',
				en: 'Section 102 trustee statement',
			},
			priority: 'required',
			howToGet: {
				he: `בקש את הדוח השנתי מחברת הנאמנות${profile.trusteeName ? ` (${profile.trusteeName})` : ''}. הדוח כולל פירוט הקצאות, הבשלות ומימושים בשנת המס.`,
				en: `Request the annual report from your trustee company${profile.trusteeName ? ` (${profile.trusteeName})` : ''}. The report details grants, vesting, and exercises for the tax year.`,
			},
			typicalAvailability: 'March each year',
			annualDeadline: '04-30',
		})
	}

	// Pension fund statement
	if (profile.hasPension) {
		requirements.push({
			formKey: 'pension_statement',
			displayName: {
				he: 'דוח שנתי של קרן הפנסיה',
				en: 'Annual pension fund statement',
			},
			priority: 'recommended',
			howToGet: {
				he: 'הדוח ניתן להורדה מפורטל קרן הפנסיה שלך. אם אין לך גישה, ניתן לפנות לסוכן הביטוח או ישירות לקרן.',
				en: 'Download from your pension fund\'s portal. If you don\'t have access, contact your insurance agent or the fund directly.',
			},
			typicalAvailability: 'March each year',
		})
	}

	// Mortgage statement
	if (profile.hasMortgage) {
		requirements.push({
			formKey: 'mortgage_statement',
			displayName: {
				he: 'אישור יתרת משכנתא שנתי',
				en: 'Annual mortgage balance statement',
			},
			priority: 'recommended',
			howToGet: {
				he: 'הורד את האישור מאתר הבנק שלך, או בקש מהסניף. האישור כולל יתרה, ריבית ששולמה, ותקופת ההלוואה.',
				en: 'Download from your bank\'s website, or request at your branch. The statement includes balance, interest paid, and loan term.',
			},
			typicalAvailability: 'January each year',
		})
	}

	// Rental income documentation
	if (profile.hasRentalIncome) {
		requirements.push({
			formKey: 'rental_income_docs',
			displayName: {
				he: 'מסמכי הכנסה משכירות',
				en: 'Rental income documentation',
			},
			priority: 'recommended',
			howToGet: {
				he: 'אספו את חוזי השכירות, אישורי תשלום ומסמכי הוצאות (תיקונים, ועד בית, ארנונה). אלו חיוניים לדיווח נכון על הכנסות משכירות.',
				en: 'Collect your rental agreements, payment confirmations, and expense documents (repairs, HOA fees, property tax). These are essential for proper rental income reporting.',
			},
			typicalAvailability: 'Ongoing',
		})
	}

	// Freelance / self-employment docs
	if (profile.hasFreelanceIncome) {
		requirements.push({
			formKey: 'freelance_income_docs',
			displayName: {
				he: 'מסמכי הכנסה מעבודה עצמאית',
				en: 'Freelance / self-employment documentation',
			},
			priority: 'required',
			howToGet: {
				he: 'אספו חשבוניות, קבלות הוצאות מוכרות, ודוח רווח והפסד. אם יש לך רואה חשבון, בקש ממנו את סיכום השנה.',
				en: 'Collect invoices, deductible expense receipts, and profit & loss report. If you have an accountant, request the annual summary.',
			},
			typicalAvailability: 'Ongoing',
			annualDeadline: '04-30',
		})
	}

	return requirements
}
