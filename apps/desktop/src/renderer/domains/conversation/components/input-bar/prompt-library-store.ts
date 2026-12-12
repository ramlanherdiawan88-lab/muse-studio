export const PROMPT_LIBRARY_STORAGE_KEY = "muse-studio:saved-prompts";

export interface SavedPrompt {
	readonly id: string;
	readonly title: string;
	readonly content: string;
	readonly createdAt: number;
}

const DEFAULT_PROMPTS: readonly SavedPrompt[] = [
	{
		id: "preset-code-review",
		title: "Code Review",
		content:
			"Review the current changes for bugs, edge cases, performance issues, and maintainability. Suggest concrete fixes.",
		createdAt: 1,
	},
	{
		id: "preset-ui-polish",
		title: "UI Polish",
		content:
			"Audit this UI component for visual hierarchy, spacing, dark/light contrast, and accessibility, then refine it.",
		createdAt: 2,
	},
	{
		id: "preset-summarize",
		title: "Summarize & Action Items",
		content: "Summarize the key points clearly in bullet form and list concrete next action items.",
		createdAt: 3,
	},
];

function getStorage(override?: Storage): Storage | null {
	if (override) return override;
	if (typeof window === "undefined") return null;
	try {
		return window.localStorage;
	} catch {
		return null;
	}
}

function isSavedPrompt(value: unknown): value is SavedPrompt {
	if (!value || typeof value !== "object") return false;
	const item = value as Record<string, unknown>;
	return (
		typeof item.id === "string" &&
		item.id.length > 0 &&
		typeof item.title === "string" &&
		typeof item.content === "string" &&
		typeof item.createdAt === "number"
	);
}

function persistPrompts(prompts: readonly SavedPrompt[], storage?: Storage): void {
	const target = getStorage(storage);
	if (!target) return;
	try {
		target.setItem(PROMPT_LIBRARY_STORAGE_KEY, JSON.stringify(prompts));
	} catch {
		// Ignore quota / private mode errors gracefully.
	}
}

/** Loads saved prompts from storage, seeding defaults on first run. */
export function loadSavedPrompts(storage?: Storage): SavedPrompt[] {
	const target = getStorage(storage);
	if (!target) return [...DEFAULT_PROMPTS];

	const raw = target.getItem(PROMPT_LIBRARY_STORAGE_KEY);
	if (raw === null) {
		persistPrompts(DEFAULT_PROMPTS, target);
		return [...DEFAULT_PROMPTS];
	}

	try {
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return parsed.filter(isSavedPrompt);
	} catch {
		return [];
	}
}

/** Prepends a new saved prompt and persists the updated list. */
export function addSavedPrompt(title: string, content: string, storage?: Storage): SavedPrompt[] {
	const cleanTitle = title.trim();
	const cleanContent = content.trim();
	const current = loadSavedPrompts(storage);
	if (!cleanTitle || !cleanContent) return current;

	const entry: SavedPrompt = {
		id: `prompt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
		title: cleanTitle,
		content: cleanContent,
		createdAt: Date.now(),
	};
	const next = [entry, ...current];
	persistPrompts(next, storage);
	return next;
}

/** Removes a saved prompt by id and persists the updated list. */
export function removeSavedPrompt(id: string, storage?: Storage): SavedPrompt[] {
	const current = loadSavedPrompts(storage);
	const next = current.filter((item) => item.id !== id);
	persistPrompts(next, storage);
	return next;
}

/** Filters saved prompts by title or content substring (case-insensitive). */
export function filterSavedPrompts(prompts: readonly SavedPrompt[], query: string): SavedPrompt[] {
	const q = query.trim().toLowerCase();
	if (!q) return [...prompts];
	return prompts.filter((item) => item.title.toLowerCase().includes(q) || item.content.toLowerCase().includes(q));
}

const VARIABLE_PATTERN = /\{\{\s*([^{}]+?)\s*\}\}/g;

/** Extracts unique `{{variable}}` names from prompt content in order of appearance. */
export function extractPromptVariables(content: string): string[] {
	const seen = new Set<string>();
	const result: string[] = [];
	for (const match of content.matchAll(VARIABLE_PATTERN)) {
		const name = match[1]?.trim();
		if (name && !seen.has(name)) {
			seen.add(name);
			result.push(name);
		}
	}
	return result;
}

/** Replaces `{{variable}}` placeholders with provided values, keeping placeholder if empty. */
export function interpolatePromptVariables(content: string, values: Readonly<Record<string, string>>): string {
	return content.replace(VARIABLE_PATTERN, (raw, name: string) => {
		const key = name.trim();
		const value = values[key]?.trim();
		return value && value.length > 0 ? value : raw;
	});
}
