import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ConnectorId } from "../../shared/connectors.js";
import {
	buildLiveConnectorsContext,
	buildLocalConnectorsPromptAddon,
	createLocalConnectorRequestTool,
	createLocalConnectorStatusTool,
	executeLocalConnectorRequest,
	validateConnectorRelativePath,
} from "./connector-bridge.js";
import { connectConnector } from "./connector-service.js";

vi.mock("electron", () => ({
	app: { getPath: () => os.tmpdir() },
	safeStorage: { isEncryptionAvailable: () => false },
}));

describe("connector-bridge", () => {
	const tmpDirs: string[] = [];

	function tempStore(): string {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "muse-connector-bridge-"));
		tmpDirs.push(dir);
		return path.join(dir, "connectors.json");
	}

	afterEach(() => {
		for (const dir of tmpDirs.splice(0)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	it("returns undefined prompt addon when no connectors are connected, and includes connected labels without tokens", async () => {
		const storePath = tempStore();
		expect(buildLocalConnectorsPromptAddon(storePath)).toBeUndefined();

		const mockFetch = vi.fn(
			async () => new Response(JSON.stringify({ login: "Rzie_Lab" }), { status: 200 }),
		) as unknown as typeof fetch;

		await connectConnector("github", "ghp_secret_12345", { storePath, fetchImpl: mockFetch });
		const addon = buildLocalConnectorsPromptAddon(storePath);
		expect(addon).toContain("github (GitHub): connected as @Rzie_Lab");
		expect(addon).toContain("local_connector_status");
		expect(addon).toContain("local_connector_request");
		expect(addon).not.toContain("ghp_secret_12345");
	});

	it("rejects unsafe or non-relative paths", () => {
		expect(validateConnectorRelativePath("user").ok).toBe(false);
		expect(validateConnectorRelativePath("https://evil.com/user").ok).toBe(false);
		expect(validateConnectorRelativePath("//evil.com/user").ok).toBe(false);
		expect(validateConnectorRelativePath("/repos/../secret").ok).toBe(false);
		expect(validateConnectorRelativePath("/user@evil.com").ok).toBe(false);
		expect(validateConnectorRelativePath("/user/repos?per_page=5")).toEqual({
			ok: true,
			path: "/user/repos?per_page=5",
		});
	});

	it("routes authenticated API requests to all 7 platforms using local tokens", async () => {
		const storePath = tempStore();
		const expectedBaseUrls: Record<ConnectorId, string> = {
			facebook: "https://graph.facebook.com/v21.0/me",
			instagram: "https://graph.facebook.com/v21.0/me",
			youtube: "https://www.googleapis.com/youtube/v3/channels",
			"google-drive": "https://www.googleapis.com/drive/v3/files",
			canva: "https://api.canva.com/rest/v1/users/me",
			threads: "https://graph.threads.net/v1.0/me",
			github: "https://api.github.com/user",
		};
		const testPaths: Record<ConnectorId, string> = {
			facebook: "/me",
			instagram: "/me",
			youtube: "/channels",
			"google-drive": "/files",
			canva: "/users/me",
			threads: "/me",
			github: "/user",
		};

		for (const id of Object.keys(expectedBaseUrls) as ConnectorId[]) {
			const calls: Array<{ url: string; auth?: string }> = [];
			const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
				const headers = (init?.headers ?? {}) as Record<string, string>;
				calls.push({ url: String(input), auth: headers.Authorization });
				return new Response(JSON.stringify({ ok: true, id, name: `user-${id}` }), { status: 200 });
			}) as unknown as typeof fetch;

			const connected = await connectConnector(id, `tok_${id}`, { storePath, fetchImpl: mockFetch });
			expect(connected.ok).toBe(true);

			const res = await executeLocalConnectorRequest(
				{ connectorId: id, path: testPaths[id] },
				{ storePath, fetchImpl: mockFetch },
			);
			expect(res.ok).toBe(true);
			expect(res.status).toBe(200);
			expect(calls.at(-1)?.url).toBe(expectedBaseUrls[id]);
			expect(calls.at(-1)?.auth).toBe(`Bearer tok_${id}`);
		}
	});

	it("executes local_connector_status and local_connector_request tools cleanly", async () => {
		const storePath = tempStore();
		const mockFetch = vi.fn(
			async () => new Response(JSON.stringify({ login: "Rzie_Lab", id: 42 }), { status: 200 }),
		) as unknown as typeof fetch;

		await connectConnector("github", "ghp_secret_tool", { storePath, fetchImpl: mockFetch });

		const controller = new AbortController();
		const statusTool = createLocalConnectorStatusTool({ storePath });
		const statusRes = await statusTool.execute({
			sessionId: "s1",
			turnId: "t1",
			toolCallId: "tc1",
			signal: controller.signal,
			input: {},
		});
		const statusText = (statusRes.content[0] as { text: string }).text;
		expect(statusText).toContain("@Rzie_Lab");
		expect(statusText).not.toContain("ghp_secret_tool");

		const requestTool = createLocalConnectorRequestTool({ storePath, fetchImpl: mockFetch });
		const reqRes = await requestTool.execute({
			sessionId: "s1",
			turnId: "t1",
			toolCallId: "tc2",
			signal: controller.signal,
			input: { connectorId: "github", path: "/user" },
		});
		const reqText = (reqRes.content[0] as { text: string }).text;
		expect(reqText).toContain('"login": "Rzie_Lab"');
		expect(reqText).not.toContain("ghp_secret_tool");
	});

	it("builds live connector context with real API profile when user asks about GitHub", async () => {
		const storePath = tempStore();
		const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input);
			if (url.endsWith("/user")) {
				return new Response(JSON.stringify({ login: "Rzie_Lab", public_repos: 12 }), { status: 200 });
			}
			return new Response(JSON.stringify([{ name: "muse-studio" }]), { status: 200 });
		}) as unknown as typeof fetch;

		await connectConnector("github", "ghp_secret_live", { storePath, fetchImpl: mockFetch });
		const ctx = await buildLiveConnectorsContext("coba cek, aku udah conect ke github, usernamenya apa", {
			storePath,
			fetchImpl: mockFetch,
		});
		expect(ctx).toContain("[LOCAL MUSE STUDIO CONNECTORS - LIVE DEVICE STATUS]");
		expect(ctx).toContain("@Rzie_Lab");
		expect(ctx).toContain("muse-studio");
		expect(ctx).not.toContain("ghp_secret_live");
	});
});
