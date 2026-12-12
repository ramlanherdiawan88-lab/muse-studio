import http from "node:http";
import type { ConnectorId } from "../../shared/connectors.js";
import { buildLiveConnectorsContext, executeLocalConnectorRequest } from "../connectors/connector-bridge.js";
import { listConnectors } from "../connectors/connector-service.js";
import { resolveMusangConfig } from "../musang/musang-account-service.js";

export const DEFAULT_LOCAL_MCP_PORT = 18625;
const MAX_BODY_BYTES = 1_048_576;

export interface LocalMcpServerStatus {
	readonly running: boolean;
	readonly port: number;
	readonly endpointUrl: string;
	readonly healthUrl: string;
	readonly toolCount: number;
	readonly lastError?: string;
}

interface JsonRpcRequest {
	readonly jsonrpc?: string;
	readonly id?: string | number | null;
	readonly method?: string;
	readonly params?: Record<string, unknown>;
}

interface McpToolDescriptor {
	readonly name: string;
	readonly description: string;
	readonly inputSchema: Readonly<Record<string, unknown>>;
}

const MCP_TOOLS: readonly McpToolDescriptor[] = [
	{
		name: "muse_chat",
		description: "Send a chat prompt to Muse Studio's local MusangAPI (Muse Spark / Muse Pro) and return the reply.",
		inputSchema: {
			type: "object",
			properties: {
				prompt: { type: "string", description: "User prompt to send to Muse AI." },
				model: { type: "string", description: "Optional model id (default: muse-spark)." },
				system: { type: "string", description: "Optional system instruction." },
			},
			required: ["prompt"],
			additionalProperties: false,
		},
	},
	{
		name: "muse_generate_image",
		description: "Generate an image using Muse Studio's local MusangAPI session.",
		inputSchema: {
			type: "object",
			properties: {
				prompt: { type: "string", description: "Image generation prompt." },
				aspect_ratio: { type: "string", description: "Optional aspect ratio such as 1:1, 16:9, 9:16." },
			},
			required: ["prompt"],
			additionalProperties: false,
		},
	},
	{
		name: "muse_generate_video",
		description: "Generate a video using Muse Studio's local MusangAPI session.",
		inputSchema: {
			type: "object",
			properties: {
				prompt: { type: "string", description: "Video generation prompt." },
			},
			required: ["prompt"],
			additionalProperties: false,
		},
	},
	{
		name: "muse_connectors_status",
		description:
			"List locally connected accounts in Muse Studio (facebook, instagram, youtube, google-drive, canva, threads, github).",
		inputSchema: {
			type: "object",
			properties: {},
			additionalProperties: false,
		},
	},
	{
		name: "muse_connector_request",
		description: "Call an authenticated API endpoint using a locally connected Muse Studio account.",
		inputSchema: {
			type: "object",
			properties: {
				connectorId: {
					type: "string",
					enum: ["facebook", "instagram", "youtube", "google-drive", "canva", "threads", "github"],
				},
				method: { type: "string", enum: ["GET", "POST", "PUT", "PATCH", "DELETE"] },
				path: { type: "string", description: "Relative API path starting with '/'." },
				body: { type: "object", description: "Optional JSON body." },
			},
			required: ["connectorId", "path"],
			additionalProperties: false,
		},
	},
];

export interface LocalMcpDeps {
	readonly fetchImpl?: typeof fetch;
	readonly storePath?: string;
	readonly resolveMusang?: () => { rootUrl: string; apiKey: string };
}

async function callMusangJson(
	endpoint: string,
	payload: Record<string, unknown>,
	deps: LocalMcpDeps,
): Promise<{ ok: boolean; status: number; data: unknown }> {
	const { rootUrl, apiKey } = (deps.resolveMusang ?? resolveMusangConfig)();
	const fetchImpl = deps.fetchImpl ?? fetch;
	const headers: Record<string, string> = {
		"Content-Type": "application/json",
		Accept: "application/json",
		...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
	};
	const res = await fetchImpl(`${rootUrl}${endpoint}`, {
		method: "POST",
		headers,
		body: JSON.stringify(payload),
	});
	const raw = await res.text();
	let data: unknown = raw;
	try {
		data = raw ? (JSON.parse(raw) as unknown) : null;
	} catch {
		data = raw;
	}
	return { ok: res.ok, status: res.status, data };
}

async function executeMcpToolCall(
	name: string,
	args: Record<string, unknown>,
	deps: LocalMcpDeps,
): Promise<{ content: Array<{ type: "text"; text: string }>; isError?: boolean }> {
	switch (name) {
		case "muse_chat": {
			const prompt = typeof args.prompt === "string" ? args.prompt : "";
			if (!prompt.trim()) {
				return { isError: true, content: [{ type: "text", text: "prompt is required." }] };
			}
			const model = typeof args.model === "string" && args.model.trim() ? args.model.trim() : "muse-spark";
			const messages: Array<{ role: string; content: string }> = [];
			if (typeof args.system === "string" && args.system.trim()) {
				messages.push({ role: "system", content: args.system.trim() });
			}
			messages.push({ role: "user", content: prompt });
			const res = await callMusangJson("/v1/chat/completions", { model, messages, stream: false }, deps);
			if (!res.ok) {
				return { isError: true, content: [{ type: "text", text: JSON.stringify(res) }] };
			}
			const data = res.data as { choices?: Array<{ message?: { content?: string } }> };
			const reply = data?.choices?.[0]?.message?.content;
			return {
				content: [{ type: "text", text: typeof reply === "string" ? reply : JSON.stringify(res.data) }],
			};
		}
		case "muse_generate_image": {
			const prompt = typeof args.prompt === "string" ? args.prompt : "";
			if (!prompt.trim()) {
				return { isError: true, content: [{ type: "text", text: "prompt is required." }] };
			}
			const payload: Record<string, unknown> = { prompt };
			if (typeof args.aspect_ratio === "string" && args.aspect_ratio.trim()) {
				payload.aspect_ratio = args.aspect_ratio.trim();
			}
			const res = await callMusangJson("/v1/images/generations", payload, deps);
			return { isError: !res.ok, content: [{ type: "text", text: JSON.stringify(res.data, null, 2) }] };
		}
		case "muse_generate_video": {
			const prompt = typeof args.prompt === "string" ? args.prompt : "";
			if (!prompt.trim()) {
				return { isError: true, content: [{ type: "text", text: "prompt is required." }] };
			}
			const res = await callMusangJson("/v1/videos", { prompt }, deps);
			return { isError: !res.ok, content: [{ type: "text", text: JSON.stringify(res.data, null, 2) }] };
		}
		case "muse_connectors_status": {
			const list = listConnectors(deps.storePath).map((c) => ({
				id: c.id,
				name: c.name,
				connected: c.connected,
				accountLabel: c.accountLabel ?? null,
			}));
			return { content: [{ type: "text", text: JSON.stringify({ connectors: list }, null, 2) }] };
		}
		case "muse_connector_request": {
			const result = await executeLocalConnectorRequest(
				{
					connectorId: args.connectorId as ConnectorId,
					method:
						typeof args.method === "string"
							? (args.method as "GET" | "POST" | "PUT" | "PATCH" | "DELETE")
							: "GET",
					path: typeof args.path === "string" ? args.path : "",
					body: args.body && typeof args.body === "object" ? (args.body as Record<string, unknown>) : undefined,
				},
				{ storePath: deps.storePath, fetchImpl: deps.fetchImpl },
			);
			return { isError: !result.ok, content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
		}
		default:
			return { isError: true, content: [{ type: "text", text: `Unknown tool: ${name}` }] };
	}
}

export async function handleMcpJsonRpc(
	req: JsonRpcRequest,
	deps: LocalMcpDeps = {},
): Promise<Record<string, unknown> | null> {
	const id = req.id ?? null;
	switch (req.method) {
		case "initialize":
			return {
				jsonrpc: "2.0",
				id,
				result: {
					protocolVersion: "2024-11-05",
					capabilities: { tools: {} },
					serverInfo: { name: "muse-studio-local-mcp", version: "1.0.0" },
				},
			};
		case "notifications/initialized":
			return null;
		case "ping":
			return { jsonrpc: "2.0", id, result: {} };
		case "tools/list":
			return { jsonrpc: "2.0", id, result: { tools: MCP_TOOLS } };
		case "tools/call": {
			const params = req.params ?? {};
			const name = typeof params.name === "string" ? params.name : "";
			const args =
				params.arguments && typeof params.arguments === "object"
					? (params.arguments as Record<string, unknown>)
					: {};
			const result = await executeMcpToolCall(name, args, deps);
			return { jsonrpc: "2.0", id, result };
		}
		default:
			return {
				jsonrpc: "2.0",
				id,
				error: { code: -32601, message: `Method not found: ${String(req.method)}` },
			};
	}
}

let activeServer: http.Server | null = null;
let activePort = DEFAULT_LOCAL_MCP_PORT;
let lastServerError: string | undefined;

export function getLocalMcpServerStatus(): LocalMcpServerStatus {
	return {
		running: activeServer !== null,
		port: activePort,
		endpointUrl: `http://127.0.0.1:${activePort}/mcp`,
		healthUrl: `http://127.0.0.1:${activePort}/health`,
		toolCount: MCP_TOOLS.length,
		...(lastServerError ? { lastError: lastServerError } : {}),
	};
}

function readJsonBody(req: http.IncomingMessage): Promise<JsonRpcRequest> {
	return new Promise((resolve, reject) => {
		const chunks: Buffer[] = [];
		let total = 0;
		req.on("data", (chunk: Buffer) => {
			total += chunk.length;
			if (total > MAX_BODY_BYTES) {
				reject(new Error("Request body too large"));
				req.destroy();
				return;
			}
			chunks.push(chunk);
		});
		req.on("end", () => {
			try {
				const raw = Buffer.concat(chunks).toString("utf8");
				resolve((raw ? JSON.parse(raw) : {}) as JsonRpcRequest);
			} catch (err) {
				reject(err);
			}
		});
		req.on("error", reject);
	});
}

export async function startLocalMcpServer(port: number = DEFAULT_LOCAL_MCP_PORT): Promise<LocalMcpServerStatus> {
	if (activeServer && activePort === port) {
		return getLocalMcpServerStatus();
	}
	if (activeServer) {
		await stopLocalMcpServer();
	}

	const server = http.createServer(async (req, res) => {
		res.setHeader("Access-Control-Allow-Origin", "*");
		res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
		res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

		if (req.method === "OPTIONS") {
			res.writeHead(204);
			res.end();
			return;
		}

		const parsedUrl = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);
		const urlPath = parsedUrl.pathname;
		if (req.method === "GET" && urlPath === "/health") {
			res.writeHead(200, { "Content-Type": "application/json" });
			res.end(JSON.stringify(getLocalMcpServerStatus()));
			return;
		}

		if (req.method === "GET" && urlPath === "/connectors/context") {
			try {
				const q = parsedUrl.searchParams.get("q") ?? "";
				const context = await buildLiveConnectorsContext(q);
				res.writeHead(200, { "Content-Type": "application/json" });
				res.end(JSON.stringify({ ok: true, context }));
			} catch (err) {
				res.writeHead(500, { "Content-Type": "application/json" });
				res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }));
			}
			return;
		}

		if (req.method === "POST" && urlPath === "/mcp") {
			try {
				const payload = await readJsonBody(req);
				const response = await handleMcpJsonRpc(payload);
				if (response === null) {
					res.writeHead(202);
					res.end();
					return;
				}
				res.writeHead(200, { "Content-Type": "application/json" });
				res.end(JSON.stringify(response));
			} catch (err) {
				res.writeHead(400, { "Content-Type": "application/json" });
				res.end(
					JSON.stringify({
						jsonrpc: "2.0",
						id: null,
						error: { code: -32700, message: err instanceof Error ? err.message : String(err) },
					}),
				);
			}
			return;
		}

		res.writeHead(404, { "Content-Type": "application/json" });
		res.end(JSON.stringify({ error: "Not found" }));
	});

	await new Promise<void>((resolve, reject) => {
		server.once("error", (err) => {
			lastServerError = err.message;
			reject(err);
		});
		server.listen(port, "127.0.0.1", () => {
			lastServerError = undefined;
			activeServer = server;
			activePort = port;
			resolve();
		});
	});

	return getLocalMcpServerStatus();
}

export async function stopLocalMcpServer(): Promise<LocalMcpServerStatus> {
	if (!activeServer) {
		return getLocalMcpServerStatus();
	}
	const server = activeServer;
	activeServer = null;
	await new Promise<void>((resolve) => {
		server.close(() => resolve());
	});
	return getLocalMcpServerStatus();
}
