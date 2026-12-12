import type { ModelsConfigData } from "@preload/api.js";
import { describe, expect, it } from "vitest";
import { buildMusangProviderConfig } from "./useMusangAccountsModel";

describe("buildMusangProviderConfig", () => {
	it("adds musang provider with muse-spark, muse-image, and muse-video models", () => {
		const initial: ModelsConfigData = {
			defaultModel: "openai/gpt-4o",
			providers: {},
		};
		const next = buildMusangProviderConfig(initial, {
			providerName: "musang",
			baseUrl: "http://127.0.0.1:18610/v1",
			apiKey: "m2a_test_key",
		});

		expect(next.defaultModel).toBe("openai/gpt-4o");
		expect(next.providers.musang?.baseUrl).toBe("http://127.0.0.1:18610/v1");
		expect(next.providers.musang?.apiKey).toBe("m2a_test_key");
		expect(next.providers.musang?.api).toBe("openai-completions");
		expect(next.providers.musang?.models?.map((m) => m.id)).toEqual(["muse-spark", "muse-image", "muse-video"]);
	});

	it("preserves existing custom models when updating musang connection", () => {
		const initial: ModelsConfigData = {
			providers: {
				musang: {
					baseUrl: "http://127.0.0.1:18610/v1",
					apiKey: "old_key",
					models: [
						{ id: "custom-muse", name: "Custom Muse", reasoning: false, input: ["text"], contextWindow: 64_000 },
					],
				},
			},
		};
		const next = buildMusangProviderConfig(initial, {
			providerName: "musang",
			baseUrl: "http://127.0.0.1:18610/v1",
			apiKey: "m2a_new_key",
		});

		expect(next.providers.musang?.apiKey).toBe("m2a_new_key");
		expect(next.providers.musang?.models?.map((m) => m.id)).toEqual(["custom-muse"]);
	});
});
