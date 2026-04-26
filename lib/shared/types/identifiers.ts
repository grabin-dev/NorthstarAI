import { createId } from '@paralleldrive/cuid2'

export type UserId = string & { readonly __brand: 'UserId' }
export type HouseholdId = string & { readonly __brand: 'HouseholdId' }
export type DocumentId = string & { readonly __brand: 'DocumentId' }
export type AccountId = string & { readonly __brand: 'AccountId' }
export type ConversationId = string & { readonly __brand: 'ConversationId' }
export type TraceId = string & { readonly __brand: 'TraceId' }

export function newId(): string {
	return createId()
}
