export const SYSTEM_USER_ID = '00000000-0000-0000-0000-000000000000'

export interface RLSClient {
	query(sql: string, params?: unknown[]): Promise<unknown>
	release(): void
}

export interface RLSPool {
	connect(): Promise<RLSClient>
}

export function createRLSWrapper(pool: RLSPool) {
	return async <T>(userId: string, callback: (client: RLSClient) => Promise<T>): Promise<T> => {
		const client = await pool.connect()
		try {
			await client.query("SELECT set_config('app.user_id', $1, true)", [userId])
			return await callback(client)
		} finally {
			client.release()
		}
	}
}
