/**
 * Provider registration for MusangAPI (GemuseAPI).
 *
 * Exposes the "musang" provider backed by MusangAPI's OpenAI-compatible
 * `/v1/chat/completions` endpoint, allowing Vetta to route chats through
 * MusangAPI's multi-account muse.ai pool.
 */

import {
	type Api,
	type AssistantMessage,
	type AssistantMessageEventStream,
	type Context,
	createAssistantMessageEventStream,
	type Model,
	type SimpleStreamOptions,
	streamSimpleOpenAICompletions,
} from "@muse/ai";
import type { ExtensionAPI } from "@muse/coding-agent";
import { MUSANG_API_KEY_ENV_VAR, resolveMusangApiKey, resolveMusangV1Url } from "./config.js";

/** Provider id registered in Vetta. */
export const MUSANG_PROVIDER_ID = "musang";

/**
 * Compat overrides for MusangAPI's Chat Completions bridge.
 * `store` and `reasoning_effort` are OpenAI-specific and omitted.
 */
export const MUSANG_COMPAT = {
	supportsStore: false,
	supportsReasoningEffort: false,
} as const;

function missingKeyMessage(): string {
	return (
		`MusangAPI provider: ${MUSANG_API_KEY_ENV_VAR} belum diset. ` +
		`Set environment variable ${MUSANG_API_KEY_ENV_VAR} (key m2a_... dari MusangAPI) ` +
		`dan pastikan server MusangAPI berjalan (default ${resolveMusangV1Url()}).`
	);
}

function withMusangCompat(model: Model<Api>): Model<"openai-completions"> {
	return {
		...model,
		api: "openai-completions" as const,
		baseUrl: model.baseUrl || resolveMusangV1Url(),
		compat: { ...model.compat, ...MUSANG_COMPAT },
	};
}

/**
 * `streamSimple` handler for the `"musang"` provider.
 *
 * Fails fast with an actionable error event if `MUSE2API_KEY` is missing;
 * otherwise delegates streaming to the built-in `openai-completions` adapter.
 */
export function streamMusang(
	model: Model<Api>,
	context: Context,
	options?: SimpleStreamOptions,
): AssistantMessageEventStream {
	const apiKey = resolveMusangApiKey(options);

	if (!apiKey) {
		const stream = createAssistantMessageEventStream();
		const output: AssistantMessage = {
			role: "assistant",
			content: [],
			api: model.api,
			provider: model.provider,
			model: model.id,
			usage: {
				input: 0,
				output: 0,
				cacheRead: 0,
				cacheWrite: 0,
				totalTokens: 0,
				cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
			},
			stopReason: "error",
			timestamp: Date.now(),
			errorMessage: missingKeyMessage(),
		};
		stream.push({ type: "error", reason: "error", error: output });
		stream.end();
		return stream;
	}

	return streamSimpleOpenAICompletions(withMusangCompat(model), context, {
		...options,
		apiKey,
	});
}

export function registerMusangProvider(api: ExtensionAPI): void {
	api.registerProvider(MUSANG_PROVIDER_ID, {
		baseUrl: resolveMusangV1Url(),
		apiKey: MUSANG_API_KEY_ENV_VAR,
		api: MUSANG_PROVIDER_ID,
		models: [
			{
				id: "muse-spark",
				name: "Muse Spark (MusangAPI Pool)",
				reasoning: false,
				input: ["text", "image"],
				cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
				contextWindow: 128_000,
				compat: { ...MUSANG_COMPAT },
			},
			{
				id: "muse-image",
				name: "Muse Image (MusangAPI Pool)",
				reasoning: false,
				input: ["text", "image"],
				cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
				contextWindow: 32_000,
				compat: { ...MUSANG_COMPAT },
			},
			{
				id: "muse-video",
				name: "Muse Video (MusangAPI Pool)",
				reasoning: false,
				input: ["text", "image"],
				cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
				contextWindow: 32_000,
				compat: { ...MUSANG_COMPAT },
			},
		],
		streamSimple: streamMusang,
	});
}
