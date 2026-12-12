import { describe, expect, it, vi } from "vitest";
import { buildConnectorAuthUrl, createPkcePair, exchangeConnectorOAuthCode } from "./connector-oauth.js";

describe("connector-oauth", () => {
	it("generates PKCE verifier and S256 challenge", () => {
		const pair = createPkcePair();
		expect(pair.verifier.length).toBeGreaterThan(20);
		expect(pair.challenge.length).toBeGreaterThan(20);
		expect(pair.challenge).not.toBe(pair.verifier);
	});

	it("builds Google Drive, Canva, and Threads OAuth URLs with expected params", () => {
		const driveUrl = new URL(
			buildConnectorAuthUrl("google-drive", { clientId: "gid", state: "st1", codeChallenge: "ch1" }),
		);
		expect(driveUrl.origin).toBe("https://accounts.google.com");
		expect(driveUrl.searchParams.get("access_type")).toBe("offline");
		expect(driveUrl.searchParams.get("code_challenge")).toBe("ch1");

		const canvaUrl = new URL(buildConnectorAuthUrl("canva", { clientId: "cid", state: "st2", codeChallenge: "ch2" }));
		expect(canvaUrl.origin).toBe("https://www.canva.com");
		expect(canvaUrl.searchParams.get("code_challenge_method")).toBe("S256");

		const threadsUrl = new URL(buildConnectorAuthUrl("threads", { clientId: "tid", state: "st3" }));
		expect(threadsUrl.origin).toBe("https://threads.net");
		expect(threadsUrl.searchParams.get("scope")).toContain("threads_basic");
	});

	it("exchanges authorization code for access and refresh tokens", async () => {
		const mockFetch = vi.fn(
			async () =>
				new Response(JSON.stringify({ access_token: "ya29.abc", refresh_token: "1//ref" }), { status: 200 }),
		) as unknown as typeof fetch;

		const res = await exchangeConnectorOAuthCode(
			"youtube",
			{ code: "code123", clientId: "cid", codeVerifier: "ver123" },
			mockFetch,
		);
		expect(res.ok).toBe(true);
		expect(res.accessToken).toBe("ya29.abc");
		expect(res.refreshToken).toBe("1//ref");
	});
});
