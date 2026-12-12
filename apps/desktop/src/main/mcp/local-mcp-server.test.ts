import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { connectConnector } from "../connectors/connector-service.js";
import { handleMcpJsonRpc } from "./local-mcp-server.js";

vi.mock("electron", () => ({
	app: { getPath: () => os.tmpdir() },
	safeStorage: { isEncryptionAvailable: () => false },
}));

describe("local-mcp-server", () => {
	const tmpDirs: string[] = [];

	function tempStore(): string {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "muse-local-mcp-"));
		tmpDirs.push(dir);
		return path.join(dir, "connectors.json");
	}

	afterEach(() => {
		for (const dir of tmpDirs.splice(0)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	it("handles initialize and tools/list", async () => {
		const init = await handleMcpJsonRpc({ jsonrpc: "2.0", id: 1, method: "initialize" });
		expect(init?.result).toMatchObject({
			serverInfo: { name: "muse-studio-local-mcp" },
		});

		const list = await handleMcpJsonRpc({ jsonrpc: "2.0", id: 2, method: "tools/list" });
		const tools = (list?.result as { tools: Array<{ name: string }> }).tools;
		expect(tools.map((t) => t.name)).toEqual([
			"muse_chat",
			"muse_generate_image",
			"muse_generate_video",
			"muse_connectors_status",
			"muse_connector_request",
		]);
	});

	it("routes muse_chat and muse_connectors_status cleanly", async () => {
		const storePath = tempStore();
		const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input);
			if (url.includes("api.github.com/user")) {
				return new Response(JSON.stringify({ login: "Rzie_Lab" }), { status: 200 });
			}
			return new Response(JSON.stringify({ choices: [{ message: { content: "Halo dari Muse!" } }] }), {
				status: 200,
			});
		}) as unknown as typeof fetch;

		await connectConnector("github", "ghp_test", { storePath, fetchImpl: mockFetch });

		const chatRes = await handleMcpJsonRpc(
			{
				jsonrpc: "2.0",
				id: 3,
				method: "tools/call",
				params: { name: "muse_chat", arguments: { prompt: "Halo" } },
			},
			{
				storePath,
				fetchImpl: mockFetch,
				resolveMusang: () => ({ rootUrl: "http://127.0.0.1:18610", apiKey: "m2a_test" }),
			},
		);
		const chatText = (chatRes?.result as { content: Array<{ text: string }> }).content[0]?.text;
		expect(chatText).toBe("Halo dari Muse!");

		const connRes = await handleMcpJsonRpc(
			{
				jsonrpc: "2.0",
				id: 4,
				method: "tools/call",
				params: { name: "muse_connectors_status", arguments: {} },
			},
			{ storePath },
		);
		const connText = (connRes?.result as { content: Array<{ text: string }> }).content[0]?.text;
		expect(connText).toContain("@Rzie_Lab");
	});
});
