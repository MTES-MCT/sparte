import type { CompositionItem } from "./types";

export function parseComposition(raw: unknown): CompositionItem[] {
	if (!raw) return [];
	try {
		const data = typeof raw === "string" ? JSON.parse(raw) : raw;
		if (!Array.isArray(data)) return [];
		return data as CompositionItem[];
	} catch {
		return [];
	}
}

// Couleur du texte du flux net : jetons de texte du DSFR (contraste 4,5:1, aussi en thème sombre)
export function getFluxNetColor(value: number): string | undefined {
	if (value > 0) return "var(--text-default-error)";
	if (value < 0) return "var(--text-default-success)";
	return undefined;
}
