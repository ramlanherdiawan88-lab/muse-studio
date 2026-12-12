import type { CodingAgentRuntimeToolRegistration } from "@muse/coding-agent/runtime";
import type { RuntimeToolDefinition } from "@muse/runtime-core/kernel";
import { CONNECTOR_CATALOG, type ConnectorId, isConnectorId } from "../../shared/connectors.js";
import { listConnectors, readConnectorAccessToken } from "./connector-service.js";

const MAX_RESPONSE_CHARS = 24_000;

interface ConnectorApiConfig {
	readonly baseUrl: string;
	readonly extraHeaders?: Readonly<Record<string, string>>;
	readonly examples: string;
}

const CONNECTOR_API_CONFIG: Record<ConnectorId, ConnectorApiConfig> = {
	facebook: {
		baseUrl: "https://graph.facebook.com/v21.0",
		examples: "GET /me?fields=id,name | GET /me/accounts | POST /{page-id}/feed",
	},
	instagram: {
		baseUrl: "https://graph.facebook.com/v21.0",
		examples:
			"GET /me/accounts?fields=id,name,instagram_business_account | GET /{ig-user-id}?fields=id,username,media_count | GET /{ig-user-id}/media?fields=id,caption,permalink",
	},
	youtube: {
		baseUrl: "https://www.googleapis.com/youtube/v3",
		examples: "GET /channels?part=snippet,statistics&mine=true | GET /search?part=snippet&forMine=true&type=video",
	},
	"google-drive": {
		baseUrl: "https://www.googleapis.com/drive/v3",
		examples:
			"GET /about?fields=user,storageQuota | GET /files?pageSize=20&fields=files(id,name,mimeType,webViewLink)",
	},
	canva: {
		baseUrl: "https://api.canva.com/rest/v1",
		examples: "GET /users/me | GET /designs",
	},
	threads: {
		baseUrl: "https://graph.threads.net/v1.0",
		examples: "GET /me?fields=id,username,name | GET /me/threads?fields=id,text,permalink",
	},
	github: {
		baseUrl: "https://api.github.com",
		extraHeaders: {
			"User-Agent": "Muse-Studio-Desktop",
			Accept: "application/vnd.github+json",
		},
		examples: "GET /user | GET /user/repos?sort=updated&per_page=10 | POST /repos/{owner}/{repo}/issues",
	},
};

export type ConnectorHttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface LocalConnectorRequestInput {
	readonly connectorId: ConnectorId;
	readonly method?: ConnectorHttpMethod;
	readonly path: string;
	readonly body?: Readonly<Record<string, unknown>>;
}

export interface LocalConnectorRequestResult {
	readonly ok: boolean;
	readonly connectorId: ConnectorId;
	readonly status?: number;
	readonly data?: unknown;
	readonly error?: string;
}

const ALLOWED_METHODS = new Set<string>(["GET", "POST", "PUT", "PATCH", "DELETE"]);

export function validateConnectorRelativePath(
	rawPath: string,
): { ok: true; path: string } | { ok: false; error: string } {
	const trimmed = rawPath.trim();
	if (!trimmed.startsWith("/")) {
		return { ok: false, error: "Path must start with '/' (relative to the platform API base URL)." };
	}
	if (trimmed.startsWith("//") || trimmed.includes("://")) {
		return { ok: false, error: "Absolute URLs or protocol-relative paths are not allowed." };
	}
	const pathOnly = trimmed.split(/[?#]/, 1)[0] ?? trimmed;
	if (pathOnly.split("/").some((segment) => segment === "..")) {
		return { ok: false, error: "Path traversal ('..') is not allowed." };
	}
	if (pathOnly.includes("@")) {
		return { ok: false, error: "Unexpected '@' in API path." };
	}
	return { ok: true, path: trimmed };
}

function truncatePayload(text: string): string {
	if (text.length <= MAX_RESPONSE_CHARS) return text;
	return `${text.slice(0, MAX_RESPONSE_CHARS)}\n...[truncated ${text.length - MAX_RESPONSE_CHARS} chars]`;
}

export async function executeLocalConnectorRequest(
	input: LocalConnectorRequestInput,
	options: { readonly storePath?: string; readonly fetchImpl?: typeof fetch } = {},
): Promise<LocalConnectorRequestResult> {
	if (!isConnectorId(input.connectorId)) {
		return {
			ok: false,
			connectorId: input.connectorId,
			error: `Unknown connectorId '${String(input.connectorId)}'. Supported: ${CONNECTOR_CATALOG.map((c) => c.id).join(", ")}.`,
		};
	}

	const method = (input.method ?? "GET").toUpperCase() as ConnectorHttpMethod;
	if (!ALLOWED_METHODS.has(method)) {
		return {
			ok: false,
			connectorId: input.connectorId,
			error: `Unsupported HTTP method '${String(input.method)}'.`,
		};
	}

	const pathCheck = validateConnectorRelativePath(input.path);
	if (!pathCheck.ok) {
		return { ok: false, connectorId: input.connectorId, error: pathCheck.error };
	}

	const token = readConnectorAccessToken(input.connectorId, options.storePath);
	if (!token) {
		return {
			ok: false,
			connectorId: input.connectorId,
			error: `Local connector '${input.connectorId}' is not connected in Muse Studio Settings -> Connectors.`,
		};
	}

	const config = CONNECTOR_API_CONFIG[input.connectorId];
	const url = `${config.baseUrl}${pathCheck.path}`;
	const headers: Record<string, string> = {
		Accept: "application/json",
		...(config.extraHeaders ?? {}),
		Authorization: `Bearer ${token}`,
	};

	let requestBody: string | undefined;
	if (input.body !== undefined && method !== "GET" && method !== "DELETE") {
		headers["Content-Type"] = "application/json";
		requestBody = JSON.stringify(input.body);
	}

	const fetchImpl = options.fetchImpl ?? fetch;
	try {
		const res = await fetchImpl(url, {
			method,
			headers,
			...(requestBody !== undefined ? { body: requestBody } : {}),
		});
		const rawText = await res.text();
		let parsed: unknown = rawText;
		try {
			parsed = rawText.length > 0 ? (JSON.parse(rawText) as unknown) : null;
		} catch {
			parsed = truncatePayload(rawText);
		}
		if (!res.ok) {
			return {
				ok: false,
				connectorId: input.connectorId,
				status: res.status,
				data: parsed,
				error: `HTTP ${res.status} from ${input.connectorId} API.`,
			};
		}
		return {
			ok: true,
			connectorId: input.connectorId,
			status: res.status,
			data: parsed,
		};
	} catch (err) {
		return {
			ok: false,
			connectorId: input.connectorId,
			error: err instanceof Error ? err.message : String(err),
		};
	}
}

/**
 * Formats a token-free summary of locally connected Muse Studio accounts for the system prompt.
 * Returns undefined when no local connectors are connected or store cannot be read.
 */
export function buildLocalConnectorsPromptAddon(storePath?: string): string | undefined {
	try {
		const statuses = listConnectors(storePath);
		const connected = statuses.filter((item) => item.connected);
		if (connected.length === 0) return undefined;
		const lines = connected.map(
			(item) => `- ${item.id} (${item.name}): connected as ${item.accountLabel ?? "Connected"}`,
		);
		return [
			"[Local Muse Studio Connectors]",
			"The user has connected these external accounts locally in Muse Studio (Settings -> Connectors):",
			...lines,
			"Important: When the user asks about these accounts (e.g. GitHub username/repos, Facebook pages, Instagram, YouTube, Google Drive, Canva, Threads), DO NOT claim they are disconnected or rely on cloud connector state. Use `local_connector_status` and `local_connector_request` tools to inspect or interact with the user's locally connected accounts.",
		].join("\n");
	} catch {
		return undefined;
	}
}

const CONNECTOR_SUMMARY_PATHS: Record<ConnectorId, readonly string[]> = {
	github: ["/user", "/user/repos?sort=updated&per_page=5"],
	facebook: ["/me?fields=id,name", "/me/accounts?fields=id,name"],
	instagram: ["/me?fields=id,name", "/me/accounts?fields=id,name,instagram_business_account{id,username}"],
	youtube: ["/channels?part=snippet,statistics&mine=true"],
	"google-drive": ["/about?fields=user,storageQuota", "/files?pageSize=10&fields=files(id,name,mimeType)"],
	canva: ["/users/me", "/designs?limit=5"],
	threads: ["/me?fields=id,username,name", "/me/threads?limit=5"],
};

const CONNECTOR_KEYWORDS: Record<ConnectorId, RegExp> = {
	github: /\b(github|repo|repos|repository|username|commit|pr|issue)\b/i,
	facebook: /\b(facebook|fb|page|pages|fanpage)\b/i,
	instagram: /\b(instagram|ig|reels|feed|followers)\b/i,
	youtube: /\b(youtube|yt|channel|subscriber)\b/i,
	"google-drive": /\b(google\s*drive|gdrive|drive)\b/i,
	canva: /\b(canva|design|designs)\b/i,
	threads: /\b(threads)\b/i,
};

/**
 * Builds a live, token-free context block for MusangAPI whenever a user message mentions
 * local Connectors or any of the 7 supported platforms.
 */
export async function buildLiveConnectorsContext(
	queryText: string,
	options: { readonly storePath?: string; readonly fetchImpl?: typeof fetch } = {},
): Promise<string> {
	const statuses = listConnectors(options.storePath);
	const connected = statuses.filter((item) => item.connected);
	if (connected.length === 0) {
		return "";
	}

	const summaryLines = connected.map(
		(item) => `- ${item.id} (${item.name}): CONNECTED as ${item.accountLabel ?? "Connected"}`,
	);

	const mentionedIds = connected
		.filter((item) => CONNECTOR_KEYWORDS[item.id].test(queryText))
		.map((item) => item.id)
		.slice(0, 2);

	const details: string[] = [];
	for (const id of mentionedIds) {
		const paths = CONNECTOR_SUMMARY_PATHS[id];
		for (const apiPath of paths) {
			const res = await executeLocalConnectorRequest({ connectorId: id, method: "GET", path: apiPath }, options);
			if (res.ok) {
				details.push(`[${id} ${apiPath}]: ${truncatePayload(JSON.stringify(res.data))}`);
			} else {
				details.push(`[${id} ${apiPath} error]: ${res.error ?? "failed"}`);
			}
		}
	}

	return [
		"[LOCAL MUSE STUDIO CONNECTORS - LIVE DEVICE STATUS]",
		"CRITICAL: These accounts ARE CONNECTED locally on the user's laptop in Muse Studio (Settings -> Connectors).",
		"Do NOT say they are disconnected or rely on cloud connector state. Answer using this live data:",
		...summaryLines,
		...(details.length > 0
			? ["", "Live API data fetched from the user's connected local account(s):", ...details]
			: []),
	].join("\n");
}

export function createLocalConnectorStatusTool(
	options: { readonly storePath?: string } = {},
): RuntimeToolDefinition<Record<string, never>> {
	return {
		name: "local_connector_status",
		label: "local_connector_status",
		description:
			"List all 7 external account connectors configured locally in Muse Studio Settings -> Connectors (facebook, instagram, youtube, google-drive, canva, threads, github), showing connection status and account label without exposing tokens.",
		inputSchema: {
			type: "object",
			properties: {},
			additionalProperties: false,
		},
		async execute() {
			const statuses = listConnectors(options.storePath).map((item) => ({
				id: item.id,
				name: item.name,
				connected: item.connected,
				accountLabel: item.accountLabel ?? null,
				lastCheckedAt: item.lastCheckedAt ?? null,
				lastError: item.lastError ?? null,
				apiExamples: CONNECTOR_API_CONFIG[item.id].examples,
			}));
			return {
				content: [{ type: "text", text: truncatePayload(JSON.stringify({ connectors: statuses }, null, 2)) }],
				details: { connectors: statuses },
			};
		},
	};
}

export function createLocalConnectorRequestTool(
	options: { readonly storePath?: string; readonly fetchImpl?: typeof fetch } = {},
): RuntimeToolDefinition<LocalConnectorRequestInput> {
	return {
		name: "local_connector_request",
		label: "local_connector_request",
		description:
			"Execute an authenticated API request using a locally connected account in Muse Studio Settings -> Connectors. Supported connectorId values: facebook, instagram, youtube, google-drive, canva, threads, github. Pass a relative API path starting with '/' (e.g. '/user' for GitHub, '/me' for Facebook/Threads, '/files' for Google Drive, '/channels?part=snippet&mine=true' for YouTube, '/users/me' for Canva).",
		inputSchema: {
			type: "object",
			properties: {
				connectorId: {
					type: "string",
					enum: CONNECTOR_CATALOG.map((item) => item.id),
					description: "Connector platform id.",
				},
				method: {
					type: "string",
					enum: ["GET", "POST", "PUT", "PATCH", "DELETE"],
					description: "HTTP method (defaults to GET).",
				},
				path: {
					type: "string",
					description: "Relative API path starting with '/', including query parameters if needed.",
				},
				body: {
					type: "object",
					description: "Optional JSON request body for POST/PUT/PATCH.",
				},
			},
			required: ["connectorId", "path"],
			additionalProperties: false,
		},
		async execute({ input }) {
			const result = await executeLocalConnectorRequest(input, options);
			const text = truncatePayload(JSON.stringify(result, null, 2));
			return {
				content: [{ type: "text", text }],
				details: result,
			};
		},
	};
}

export function createLocalConnectorToolRegistrations(
	options: { readonly storePath?: string; readonly fetchImpl?: typeof fetch } = {},
): readonly CodingAgentRuntimeToolRegistration[] {
	return [
		{
			tool: createLocalConnectorStatusTool(options) as unknown as RuntimeToolDefinition,
			scopeUse: ["project", "conversation"],
			category: "external",
			modelOrder: 2510,
		},
		{
			tool: createLocalConnectorRequestTool(options) as unknown as RuntimeToolDefinition,
			scopeUse: ["project", "conversation"],
			category: "external",
			modelOrder: 2511,
		},
	];
}
