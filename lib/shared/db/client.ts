import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'

let _sql: ReturnType<typeof postgres> | undefined

export function getPostgresClient(databaseUrl: string) {
	if (_sql) return _sql
	_sql = postgres(databaseUrl, { max: 20 })
	return _sql
}

export function getDrizzle(databaseUrl: string) {
	const sql = getPostgresClient(databaseUrl)
	return drizzle(sql)
}

export type DrizzleClient = ReturnType<typeof drizzle>
