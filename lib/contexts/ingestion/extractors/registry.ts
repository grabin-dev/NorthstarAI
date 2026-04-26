import type { IExtractor } from './types'

const extractors = new Map<string, IExtractor>()

export function registerExtractor(extractor: IExtractor) {
	extractors.set(extractor.key, extractor)
}

export function getExtractor(key: string): IExtractor | undefined {
	return extractors.get(key)
}

export function getAllExtractors(): IExtractor[] {
	return [...extractors.values()]
}

export function getExtractorHints() {
	return [...extractors.values()].map((e) => ({
		key: e.key,
		displayName: e.displayName,
		hints: e.classifierHints,
	}))
}
