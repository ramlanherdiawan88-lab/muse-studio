/**
 * Custom Provider: Meta (Meta Model API)
 *
 * Registers Meta's Muse models as the "meta" provider, served through
 * Meta Model API at https://api.meta.ai/v1.
 *
 * Meta Model API is OpenAI-compatible (Chat Completions), so streaming, tool
 * calls, usage and cost are handled by the built-in openai-completions adapter
 * — the same reuse pattern as the built-in DeepSeek / NVIDIA providers
 * (packages/ai/src/providers/deepseek.ts). This extension only adds:
 *   - a distinct api id ("meta") so the built-in OpenAI adapter is untouched,
 *   - a clear error when the API key is missing, instead of a cryptic 401.
 *
 * Auth: MODEL_API_KEY (Meta's official env var name). The key is never
 * hardcoded and never logged; it is resolved at call time from the
 * environment (or from a key stored in Vetta's credential store).
 *
 * Usage:
 *   # Install (no extra dependencies: @muse/ai resolves from the monorepo,
 *   # same as the custom-provider-anthropic example)
 *   cd packages/coding-agent/examples/extensions/custom-provider-meta
 *   bun install
 *
 *   # Run the CLI with this extension
 *   MODEL_API_KEY=<key> vetta -e ./packages/coding-agent/examples/extensions/custom-provider-meta
 *
 * Then use /model to select meta/muse-spark-1.3 (default), meta/muse-wonder-1.0
 * or meta/muse-ember-1.0.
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

/** Meta Model API base URL (OpenAI-compatible Chat Completions endpoint). */
const META_BASE_URL = "https://api.meta.ai/v1";

/** Official Meta Model API key env var (see https://dev.meta.ai). */
const META_API_KEY_ENV_VAR = "MODEL_API_KEY";

/**
 * Placeholder the model runtime returns for custom providers when no key can
 * be resolved (packages/coding-agent/src/models/model-runtime.ts). It is not
 * a usable credential and must be treated the same as "no key".
 */
const NO_AUTH_PLACEHOLDER = "no-auth-needed-for-local-provider";

/**
 * Compat overrides for Meta's Chat Completions endpoint.
 *
 * Meta's API is OpenAI-compatible, but two OpenAI-only request fields are
 * left out defensively until a live call proves the endpoint accepts them:
 * - `store`: only meaningful for OpenAI's own server-side storage.
 * - `reasoning_effort`: the parameter mapping for Meta's reasoning controls
 *   is not verified yet (models still reason internally; only the effort
 *   override is unavailable). The models below therefore also set
 *   `reasoning: false` for now.
 */
const META_COMPAT = {
	supportsStore: false,
	supportsReasoningEffort: false,
} as const;

/**
 * Resolve the effective Meta API key for one call.
 *
 * Priority: environment variable first, then the key the runtime resolved
 * (e.g. a key stored in Vetta's credential store). Returns undefined when
 * no usable key exists, so the caller can report it clearly instead of
 * sending a bogus credential to the API.
 */
function resolveMetaApiKey(options?: SimpleStreamOptions): string | undefined {
	const envKey = typeof process !== "undefined" ? process.env[META_API_KEY_ENV_VAR] : undefined;
	if (envKey) return envKey;

	const optionKey = options?.apiKey;
	if (optionKey && optionKey !== META_API_KEY_ENV_VAR && optionKey !== NO_AUTH_PLACEHOLDER) {
		return optionKey;
	}
	return undefined;
}

/** Map a registered "meta" model onto the shared openai-completions model shape. */
function withMetaCompat(model: Model<Api>): Model<"openai-completions"> {
	return {
		...model,
		api: "openai-completions" as const,
		compat: { ...model.compat, ...META_COMPAT },
	};
}

/** Build the error message emitted when no API key is available. */
function missingKeyMessage(): string {
	return (
		"Meta provider: MODEL_API_KEY belum diset. " +
		"Set environment variable MODEL_API_KEY dengan API key Meta Model API " +
		"(buat di https://dev.meta.ai) lalu jalankan ulang, atau simpan key lewat " +
		"pengaturan provider di Vetta. Tanpa key, model Meta tidak bisa dipakai."
	);
}

/**
 * streamSimple for the "meta" api id.
 *
 * When the key is missing, emits a single clear error event and ends the
 * stream — no network call is attempted and nothing crashes. Otherwise it
 * delegates to the built-in openai-completions streaming implementation.
 */
function streamMeta(model: Model<Api>, context: Context, options?: SimpleStreamOptions): AssistantMessageEventStream {
	const apiKey = resolveMetaApiKey(options);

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

	return streamSimpleOpenAICompletions(withMetaCompat(model), context, {
		...options,
		apiKey,
	});
}

// =============================================================================
// Extension Entry Point
// =============================================================================

export default function (api: ExtensionAPI) {
	api.registerProvider("meta", {
		baseUrl: META_BASE_URL,
		apiKey: META_API_KEY_ENV_VAR,
		api: "meta",

		models: [
			{
				id: "muse-spark-1.3",
				name: "Muse Spark 1.3 (Meta)",
				reasoning: false,
				input: ["text", "image"],
				// Cost in USD per 1M tokens (Meta Model API, public preview).
				cost: { input: 1.25, output: 4.25, cacheRead: 0.15, cacheWrite: 0 },
				contextWindow: 1048576,
				compat: { ...META_COMPAT },
			},
			{
				id: "muse-wonder-1.0",
				name: "Muse Wonder 1.0 (Meta)",
				reasoning: false,
				input: ["text", "image"],
				// Cost in USD per 1M tokens (Meta Model API, preview).
				cost: { input: 4, output: 20, cacheRead: 0, cacheWrite: 0 },
				contextWindow: 1048576,
				compat: { ...META_COMPAT },
			},
			{
				id: "muse-ember-1.0",
				name: "Muse Ember 1.0 (Meta)",
				reasoning: false,
				input: ["text", "image"],
				// Cost in USD per 1M tokens (Meta Model API).
				cost: { input: 0.1, output: 0.5, cacheRead: 0, cacheWrite: 0 },
				contextWindow: 1048576,
				compat: { ...META_COMPAT },
			},
		],

		streamSimple: streamMeta,
	});
}
