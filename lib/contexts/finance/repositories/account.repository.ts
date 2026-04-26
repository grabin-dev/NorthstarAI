export interface IAccountRepository {
	findOrCreate(params: {
		userId: string
		institution: string
		kind: string
		displayName: string
		currency: string
	}): Promise<{ id: string }>
}
