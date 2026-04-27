import type { OnboardingStep } from './types'

/**
 * The onboarding questionnaire steps.
 *
 * Each step has bilingual questions (Hebrew + English) and conditional logic
 * via `dependsOn`. The questionnaire is designed to feel conversational --
 * like a real CFP asking about your financial life.
 */
export function getQuestionnaireSteps(): OnboardingStep[] {
	return [
		{
			id: 'hasEmployer',
			question: {
				he: 'האם יש לך מעסיק?',
				en: 'Do you have an employer?',
			},
			type: 'boolean',
		},
		{
			id: 'employerName',
			question: {
				he: 'מה שם המעסיק שלך?',
				en: 'What is your employer\'s name?',
			},
			type: 'text',
			dependsOn: { field: 'hasEmployer', value: true },
		},
		{
			id: 'hasEquity',
			question: {
				he: 'האם אתה מקבל תגמול הוני (מניות, RSU, ESPP)?',
				en: 'Do you receive equity compensation (RSU, ESPP)?',
			},
			type: 'boolean',
		},
		{
			id: 'equityBroker',
			question: {
				he: 'באיזה ברוקר המניות שלך מנוהלות?',
				en: 'Which broker manages your equity?',
			},
			type: 'select',
			options: [
				{ value: 'schwab', label: { he: 'שוואב (Schwab)', en: 'Schwab' } },
				{ value: 'etrade', label: { he: 'E*Trade', en: 'E*Trade' } },
				{ value: 'fidelity', label: { he: 'פידליטי (Fidelity)', en: 'Fidelity' } },
				{ value: 'other', label: { he: 'אחר', en: 'Other' } },
			],
			dependsOn: { field: 'hasEquity', value: true },
		},
		{
			id: 'has102Trustee',
			question: {
				he: 'האם יש לך נאמן לפי סעיף 102?',
				en: 'Do you have a Section 102 trustee?',
			},
			type: 'boolean',
		},
		{
			id: 'trusteeName',
			question: {
				he: 'מה שם חברת הנאמנות?',
				en: 'What is the name of the trustee company?',
			},
			type: 'text',
			dependsOn: { field: 'has102Trustee', value: true },
		},
		{
			id: 'hasPension',
			question: {
				he: 'האם יש לך קרן פנסיה?',
				en: 'Do you have a pension fund?',
			},
			type: 'boolean',
		},
		{
			id: 'hasMortgage',
			question: {
				he: 'האם יש לך משכנתא?',
				en: 'Do you have a mortgage?',
			},
			type: 'boolean',
		},
		{
			id: 'hasRentalIncome',
			question: {
				he: 'האם יש לך הכנסה משכירות?',
				en: 'Do you have rental income?',
			},
			type: 'boolean',
		},
		{
			id: 'hasFreelanceIncome',
			question: {
				he: 'האם יש לך הכנסה מעבודה עצמאית (פרילנס)?',
				en: 'Do you have freelance or self-employment income?',
			},
			type: 'boolean',
		},
	]
}
