import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { connectConnector, disconnectConnector, listConnectors, testConnector } from "./connector-service.js";

vi.mock("electron", () => ({
	app: { getPath: () => os.tmpdir() },
	safeStorage: { isEncryptionAvailable: () => false },
}));

describe("connector-service", () => {
	const tmpDirs: string[] = [];

	function tempStore(): string {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "muse-connectors-"));
		tmpDirs.push(dir);
		return path.join(dir, "connectors.json");
	}

	afterEach(() => {
		for (const dir of tmpDirs.splice(0)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	it("lists all 7 platforms as disconnected initially", () => {
		const storePath = tempStore();
		const list = listConnectors(storePath);
		expect(list.map((c) => c.id)).toEqual([
			"facebook",
			"instagram",
			"youtube",
			"google-drive",
			"canva",
			"threads",
			"github",
		]);
		expect(list.every((c) => !c.connected)).toBe(true);
	});

	it("verifies, persists, tests, and disconnects a GitHub connector", async () => {
		const storePath = tempStore();
		const mockFetch = vi.fn(
			async () => new Response(JSON.stringify({ login: "mochamad" }), { status: 200 }),
		) as unknown as typeof fetch;

		const connected = await connectConnector("github", "ghp_test_token", { storePath, fetchImpl: mockFetch });
		expect(connected.ok).toBe(true);
		expect(connected.status?.connected).toBe(true);
		expect(connected.status?.accountLabel).toBe("@mochamad");

		const tested = await testConnector("github", { storePath, fetchImpl: mockFetch });
		expect(tested.ok).toBe(true);
		expect(tested.status?.accountLabel).toBe("@mochamad");

		const disconnected = disconnectConnector("github", storePath);
		expect(disconnected.ok).toBe(true);
		expect(disconnected.status?.connected).toBe(false);
	});
});
