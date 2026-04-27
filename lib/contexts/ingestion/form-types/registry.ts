import type { ClassifierHint } from '../extractors/types'
import type { FormTypeDefinition } from './types'

const formTypes = new Map<string, FormTypeDefinition>()

export function registerFormType(def: FormTypeDefinition) {
	formTypes.set(def.key, def)
}

export function getFormType(key: string): FormTypeDefinition | undefined {
	return formTypes.get(key)
}

export function getAllFormTypes(): FormTypeDefinition[] {
	return [...formTypes.values()]
}

export function getAllClassifierHints(): Array<{
	key: string
	displayName: Record<string, string>
	hints: ClassifierHint[]
}> {
	return [...formTypes.values()].map((d) => ({
		key: d.key,
		displayName: d.displayName,
		hints: d.classifierHints,
	}))
}

/** For testing only — clears all registered form types. */
export function clearFormTypes() {
	formTypes.clear()
}
