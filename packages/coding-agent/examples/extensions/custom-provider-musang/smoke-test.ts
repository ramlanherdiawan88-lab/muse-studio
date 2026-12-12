/**
 * Offline smoke test for custom-provider-musang.
 *
 * Run from the repo root (after `bun install`):
 *   bun run packages/coding-agent/examples/extensions/custom-provider-musang/smoke-test.ts
 */

import type { AssistantMessageEvent, Context, Model, SimpleStreamOptions } from "@muse/ai";
import type { ExtensionAPI, ExtensionCommandContext } from "@muse/coding-agent";
import { MusangClient } from "./client.js";
import { createMusangCommandHandler } from "./commands.js";
import registerMusangExtension from "./index.js";

let failures = 0;

function check(name: string, condition: boolean, detail?: string): void {
	if (condition) {
		console.log(`  ok   ${name}`);
	} else {
		failures += 1;
		console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ""}`);
	}
}

function assertEqual<T>(name: string, actual: T, expected: T): void {
	check(name, actual === expected, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

async function collectEvents(stream: AsyncIterable<AssistantMessageEvent>): Promise<AssistantMessageEvent[]> {
	const events: AssistantMessageEvent[] = [];
	for await (const event of stream) {
		events.push(event);
	}
	return events;
}

// ---------------------------------------------------------------------------
// 1. Extension registration
// ---------------------------------------------------------------------------
console.log("1. registration");

let registeredProvider: { name: string; config: Record<string, unknown> } | undefined;
let registeredCommand: { name: string; options: Record<string, unknown> } | undefined;

const stubApi = {
	registerProvider(name: string, config: Record<string, unknown>): void {
		registeredProvider = { name, config };
	},
	registerCommand(name: string, options: Record<string, unknown>): void {
		registeredCommand = { name, options };
	},
} as unknown as ExtensionAPI;

registerMusangExtension(stubApi);

check("provider registered", Boolean(registeredProvider));
assertEqual("provider name", registeredProvider?.name, "musang");
assertEqual("provider baseUrl", registeredProvider?.config.baseUrl, "http://127.0.0.1:18610/v1");
assertEqual("provider apiKey env", registeredProvider?.config.apiKey, "MUSE2API_KEY");
assertEqual("command registered", registeredCommand?.name, "musang");

const models = registeredProvider?.config.models as Array<Record<string, unknown>> | undefined;
check("three models registered", Array.isArray(models) && models.length === 3);

// ---------------------------------------------------------------------------
// 2. Missing key -> error event without network
// ---------------------------------------------------------------------------
console.log("2. missing key");

delete process.env.MUSE2API_KEY;
const originalFetch = globalThis.fetch;
globalThis.fetch = (() => {
	throw new Error("network must not be called without a key");
}) as unknown as typeof fetch;

const streamSimple = registeredProvider?.config.streamSimple as (
	model: Model<"musang">,
	context: Context,
	options?: SimpleStreamOptions,
) => AsyncIterable<AssistantMessageEvent>;

const testModel = {
	id: "muse-spark",
	name: "Muse Spark",
	provider: "musang",
	api: "musang",
	baseUrl: "http://127.0.0.1:18610/v1",
	reasoning: false,
	input: ["text"],
	cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
	contextWindow: 128_000,
} as unknown as Model<"musang">;

const testContext = {
	messages: [{ role: "user", content: "halo" }],
	systemPrompt: "Bantu user.",
} as unknown as Context;

const missingKeyEvents = await collectEvents(streamSimple(testModel, testContext));
check(
	"missing key emits error event",
	missingKeyEvents.some((e) => e.type === "error" && e.error.errorMessage?.includes("MUSE2API_KEY")),
);

// ---------------------------------------------------------------------------
// 3. Client & /musang command with stub fetch
// ---------------------------------------------------------------------------
console.log("3. client & command");

process.env.MUSE2API_KEY = "m2a_test_key";
const stubFetch = (async (input: string | URL) => {
	const url = String(input);
	if (url.endsWith("/healthz")) {
		return new Response(JSON.stringify({ ok: true }), { status: 200 });
	}
	if (url.endsWith("/admin/status")) {
		return new Response(JSON.stringify({ accounts_total: 3, accounts_ready: 2 }), { status: 200 });
	}
	if (url.endsWith("/admin/accounts")) {
		return new Response(JSON.stringify([{ id: "acc-1", name: "Akun Utama", status: "ready" }]), {
			status: 200,
		});
	}
	return new Response("not found", { status: 404 });
}) as unknown as typeof fetch;

globalThis.fetch = originalFetch;

const client = new MusangClient({ fetchImpl: stubFetch });
const handler = createMusangCommandHandler(() => client);

const notifications: Array<{ message: string; type?: string }> = [];
const stubCtx = {
	ui: {
		notify(message: string, type?: string) {
			notifications.push({ message, type });
		},
	},
} as unknown as ExtensionCommandContext;

await handler("status", stubCtx);
check(
	"/musang status notifies health and pool",
	notifications[0]?.message.includes("health=OK") && notifications[0]?.message.includes("2/3"),
);

await handler("accounts", stubCtx);
check(
	"/musang accounts lists accounts",
	notifications[1]?.message.includes("Akun Utama") && notifications[1]?.message.includes("acc-1"),
);

if (failures > 0) {
	console.error(`\n${failures} check(s) failed.`);
	process.exit(1);
}
console.log("\nAll checks passed.");
