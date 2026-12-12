/**
 * Offline smoke test for the custom-provider-meta extension.
 *
 * Verifies, without a real API key and without any network call:
 *   1. the factory registers provider "meta" with the right base URL,
 *      env var name, api id and the three Muse models;
 *   2. calling streamSimple with no key ends the stream with a clear
 *      "MODEL_API_KEY belum diset" error (a throwing fetch proves no
 *      network attempt is made on this path);
 *   3. calling streamSimple with a (fake) key delegates to the built-in
 *      openai-completions adapter: the stub fetch receives a Chat
 *      Completions request for https://api.meta.ai/v1/chat/completions
 *      with the right model and Bearer key, and the canned SSE reply is
 *      surfaced as text events + a done event.
 *
 * Run from the repo root:
 *   bun run packages/coding-agent/examples/extensions/custom-provider-meta/smoke-test.ts
 */

import type { AssistantMessageEvent, Context, Model, SimpleStreamOptions } from "@muse/ai";
import type { ExtensionAPI } from "@muse/coding-agent";
import registerMeta from "./index.js";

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

async function collectEvents(
	stream: AsyncIterable<AssistantMessageEvent>,
	timeoutMs = 10_000,
): Promise<AssistantMessageEvent[]> {
	const events: AssistantMessageEvent[] = [];
	const timeout = new Promise<never>((_resolve, reject) => {
		setTimeout(() => reject(new Error("timed out waiting for stream to end")), timeoutMs);
	});
	await Promise.race([
		(async () => {
			for await (const event of stream) events.push(event);
		})(),
		timeout,
	]);
	return events;
}

function getHeader(headers: HeadersInit | undefined, name: string): string | undefined {
	if (!headers) return undefined;
	if (headers instanceof Headers) return headers.get(name) ?? undefined;
	if (Array.isArray(headers)) {
		return headers.find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1];
	}
	const record = headers as Record<string, string>;
	for (const [key, value] of Object.entries(record)) {
		if (key.toLowerCase() === name.toLowerCase()) return value;
	}
	return undefined;
}

// ---------------------------------------------------------------------------
// 1. Registration
// ---------------------------------------------------------------------------
console.log("1. registration");

type CapturedRegistration = { name: string; config: Record<string, unknown> };
let captured: CapturedRegistration | undefined;

const stubApi = {
	registerProvider(name: string, config: Record<string, unknown>): void {
		captured = { name, config };
	},
} as unknown as ExtensionAPI;

registerMeta(stubApi);

if (!captured) {
	console.log("  FAIL registerProvider was never called");
	process.exit(1);
}

const { name: providerName, config } = captured;
assertEqual("provider name is meta", providerName, "meta");
assertEqual("baseUrl", config.baseUrl, "https://api.meta.ai/v1");
assertEqual("apiKey env var", config.apiKey, "MODEL_API_KEY");
assertEqual("api id", config.api, "meta");

const models = config.models as Array<Record<string, unknown>> | undefined;
check("three models registered", Array.isArray(models) && models.length === 3);
const expectedModels = [
	{ id: "muse-spark-1.3", input: 1.25, output: 4.25, cacheRead: 0.15 },
	{ id: "muse-wonder-1.0", input: 4, output: 20, cacheRead: 0 },
	{ id: "muse-ember-1.0", input: 0.1, output: 0.5, cacheRead: 0 },
];
if (models) {
	for (let i = 0; i < expectedModels.length; i++) {
		const model = models[i] as Record<string, unknown>;
		const expected = expectedModels[i] as { id: string; input: number; output: number; cacheRead: number };
		assertEqual(`model[${i}] id`, model.id, expected.id);
		assertEqual(`model[${i}] contextWindow`, model.contextWindow, 1048576);
		assertEqual(`model[${i}] reasoning off`, model.reasoning, false);
		const cost = model.cost as Record<string, number>;
		assertEqual(`model[${i}] cost.input`, cost.input, expected.input);
		assertEqual(`model[${i}] cost.output`, cost.output, expected.output);
		assertEqual(`model[${i}] cost.cacheRead`, cost.cacheRead, expected.cacheRead);
		const compat = model.compat as Record<string, unknown> | undefined;
		assertEqual(`model[${i}] compat.supportsStore false`, compat?.supportsStore, false);
		assertEqual(`model[${i}] compat.supportsReasoningEffort false`, compat?.supportsReasoningEffort, false);
	}
}

const streamSimple = config.streamSimple as
	| ((model: Model<"meta">, context: Context, options?: SimpleStreamOptions) => AsyncIterable<AssistantMessageEvent>)
	| undefined;
check("streamSimple is a function", typeof streamSimple === "function");

if (!models || !streamSimple) {
	console.log("aborting: registration incomplete");
	process.exit(1);
}

const sparkDef = models[0] as Record<string, unknown>;
const model = {
	...sparkDef,
	provider: "meta",
	api: "meta",
	baseUrl: "https://api.meta.ai/v1",
} as unknown as Model<"meta">;
const context = {
	messages: [{ role: "user", content: "halo" }],
	systemPrompt: "Kamu asisten yang membantu.",
} as unknown as Context;

// ---------------------------------------------------------------------------
// 2. Missing key -> clear error, no network attempt
// ---------------------------------------------------------------------------
console.log("2. missing key");

delete process.env.MODEL_API_KEY;

const throwingFetch = (): Promise<Response> => {
	throw new Error("network must not be attempted without a key");
};

const missingKeyEvents = await collectEvents(streamSimple(model, context, { fetch: throwingFetch as typeof fetch }));
const errorEvent = missingKeyEvents.find((event) => event.type === "error");
check("missing key emits an error event", errorEvent !== undefined);
if (errorEvent && errorEvent.type === "error") {
	const message = errorEvent.error.errorMessage ?? "";
	check("error message names MODEL_API_KEY", message.includes("MODEL_API_KEY"), message);
	check("error message is in Indonesian", message.includes("belum diset"), message);
}
check("missing key stream ends without text", !missingKeyEvents.some((event) => event.type === "text_delta"));

// ---------------------------------------------------------------------------
// 3. Delegation with stub fetch (fake key, canned SSE, no real network)
// ---------------------------------------------------------------------------
console.log("3. delegation with stub fetch");

process.env.MODEL_API_KEY = "test-key-tidak-asli";

let capturedRequest: { url: string; authorization?: string; body: Record<string, unknown> } | undefined;
const sseBody =
	`data: {"id":"chatcmpl-test","object":"chat.completion.chunk","created":0,"model":"muse-spark-1.3","choices":[{"index":0,"delta":{"role":"assistant","content":"halo"},"finish_reason":null}]}\n\n` +
	`data: {"id":"chatcmpl-test","object":"chat.completion.chunk","created":0,"model":"muse-spark-1.3","choices":[{"index":0,"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":10,"completion_tokens":2,"total_tokens":12}}\n\n` +
	`data: [DONE]\n\n`;

const stubFetch = async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
	const bodyText = typeof init?.body === "string" ? init.body : "";
	capturedRequest = {
		url: String(url),
		authorization: getHeader(init?.headers, "authorization"),
		body: bodyText ? (JSON.parse(bodyText) as Record<string, unknown>) : {},
	};
	return new Response(sseBody, {
		status: 200,
		headers: { "content-type": "text/event-stream" },
	});
};

const delegatedEvents = await collectEvents(streamSimple(model, context, { fetch: stubFetch as typeof fetch }));

check("stub fetch was called", capturedRequest !== undefined);
if (capturedRequest) {
	assertEqual("request URL", capturedRequest.url, "https://api.meta.ai/v1/chat/completions");
	assertEqual("authorization header", capturedRequest.authorization, "Bearer test-key-tidak-asli");
	assertEqual("request model", capturedRequest.body.model, "muse-spark-1.3");
	assertEqual("request is streaming", capturedRequest.body.stream, true);
	check("request has no store field", !("store" in capturedRequest.body));
	check("request has no reasoning_effort field", !("reasoning_effort" in capturedRequest.body));
}

const textDeltas = delegatedEvents
	.filter((event) => event.type === "text_delta")
	.map((event) => (event as { delta: string }).delta);
check("text delta surfaced", textDeltas.join("") === "halo", JSON.stringify(textDeltas));

const doneEvent = delegatedEvents.find((event) => event.type === "done");
check("done event emitted", doneEvent !== undefined);
if (doneEvent && doneEvent.type === "done") {
	const textBlock = doneEvent.message.content.find((block) => block.type === "text");
	check(
		"final message text is halo",
		textBlock?.type === "text" && textBlock.text === "halo",
		JSON.stringify(doneEvent.message.content),
	);
	assertEqual("final stop reason", doneEvent.message.stopReason, "stop");
}

delete process.env.MODEL_API_KEY;

// ---------------------------------------------------------------------------
console.log(failures === 0 ? "\nSMOKE TEST PASSED" : `\nSMOKE TEST FAILED (${failures} failure(s))`);
process.exit(failures === 0 ? 0 : 1);
