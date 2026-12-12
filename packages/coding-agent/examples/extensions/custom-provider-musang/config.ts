/**
 * Configuration & credential resolution for the MusangAPI (GemuseAPI) extension.
 *
 * MusangAPI runs an OpenAI-compatible multi-account proxy for muse.ai,
 * defaulting to http://127.0.0.1:18610 with Bearer auth via MUSE2API_KEY.
 */

import type { SimpleStreamOptions } from "@muse/ai";

/** Default MusangAPI root URL (without /v1 suffix). */
export const DEFAULT_MUSANG_ROOT_URL = "http://127.0.0.1:18610";

/** Environment variable for the MusangAPI Bearer key (starts with m2a_). */
export const MUSANG_API_KEY_ENV_VAR = "MUSE2API_KEY";

/** Optional environment variables to override the MusangAPI root URL. */
export const MUSANG_BASE_URL_ENV_VARS = ["MUSANG_BASE_URL", "MUSE2API_BASE_URL"] as const;

/**
 * Placeholder returned by Vetta's model runtime when no key is resolved.
 * Treated identically to an unset key.
 */
const NO_AUTH_PLACEHOLDER = "no-auth-needed-for-local-provider";

/** Strip trailing slashes and an optional trailing `/v1` segment. */
export function normalizeMusangRootUrl(rawUrl: string): string {
	const trimmed = rawUrl.trim().replace(/\/+$/, "");
	return trimmed.replace(/\/v1$/i, "") || DEFAULT_MUSANG_ROOT_URL;
}

/** Resolve the MusangAPI root URL (e.g. `http://127.0.0.1:18610`). */
export function resolveMusangRootUrl(overrideUrl?: string): string {
	if (overrideUrl && overrideUrl.trim().length > 0) {
		return normalizeMusangRootUrl(overrideUrl);
	}
	if (typeof process !== "undefined") {
		for (const envName of MUSANG_BASE_URL_ENV_VARS) {
			const value = process.env[envName];
			if (value && value.trim().length > 0) {
				return normalizeMusangRootUrl(value);
			}
		}
	}
	return DEFAULT_MUSANG_ROOT_URL;
}

/** Resolve the OpenAI-compatible `/v1` base URL for MusangAPI. */
export function resolveMusangV1Url(overrideUrl?: string): string {
	return `${resolveMusangRootUrl(overrideUrl)}/v1`;
}

/**
 * Resolve the effective MusangAPI key for a request.
 *
 * Priority: `MUSE2API_KEY` env var first, then `options.apiKey` (when not a
 * placeholder or env var name).
 */
export function resolveMusangApiKey(options?: Pick<SimpleStreamOptions, "apiKey">): string | undefined {
	const envKey = typeof process !== "undefined" ? process.env[MUSANG_API_KEY_ENV_VAR] : undefined;
	if (envKey && envKey.trim().length > 0) {
		return envKey.trim();
	}

	const optionKey = options?.apiKey;
	if (
		optionKey &&
		optionKey.trim().length > 0 &&
		optionKey !== MUSANG_API_KEY_ENV_VAR &&
		optionKey !== NO_AUTH_PLACEHOLDER
	) {
		return optionKey.trim();
	}

	return undefined;
}
