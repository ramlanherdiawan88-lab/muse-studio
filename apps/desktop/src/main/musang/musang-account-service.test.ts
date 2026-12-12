import { describe, expect, it, vi } from "vitest";
import {
	addMusangAccountCookies,
	buildMusangCookiePayload,
	deleteMusangAccount,
	fetchMusangPoolStatus,
	parseDotEnv,
	parseProxyUrl,
	saveMusangAccountProxy,
	testMusangAccountProxy,
} from "./musang-account-service.js";

describe("musang-account-service", () => {
	it("parses .env values including quoted strings and ignores comments", () => {
		const parsed = parseDotEnv(`
# comment
MUSE2API_KEY="m2a_secret_123"
MUSE2API_PORT=18610
EMPTY=
`);
		expect(parsed.MUSE2API_KEY).toBe("m2a_secret_123");
		expect(parsed.MUSE2API_PORT).toBe("18610");
		expect(parsed.EMPTY).toBe("");
	});

	it("extracts essential hatch_sess cookie and expiration timestamps", () => {
		const payload = buildMusangCookiePayload([
			{ name: "hatch_sess", value: "abc.123", expirationDate: 1900000000.9 },
			{ name: "other", value: "xyz" },
		]);
		expect(payload.hasEssential).toBe(true);
		expect(payload.cookies).toEqual({ hatch_sess: "abc.123", other: "xyz" });
		expect(payload.expires).toEqual({ hatch_sess: 1900000000 });
	});

	it("reports unreachable when /healthz fails", async () => {
		const mockFetch = vi.fn().mockRejectedValue(new Error("ECONNREFUSED")) as unknown as typeof fetch;
		const status = await fetchMusangPoolStatus({ rootUrl: "http://127.0.0.1:18610", apiKey: "m2a_test" }, mockFetch);
		expect(status.reachable).toBe(false);
		expect(status.accounts).toEqual([]);
	});

	it("returns accounts from /admin/accounts when MusangAPI is healthy", async () => {
		const mockFetch = vi.fn(async (input: string | URL) => {
			const url = String(input);
			if (url.endsWith("/healthz")) {
				return new Response(JSON.stringify({ ok: true }), { status: 200 });
			}
			return new Response(
				JSON.stringify({
					accounts: [{ id: "acc-1", label: "Akun Muse 1", status: "ready", enabled: true, busy: false }],
				}),
				{ status: 200 },
			);
		}) as unknown as typeof fetch;

		const status = await fetchMusangPoolStatus({ rootUrl: "http://127.0.0.1:18610", apiKey: "m2a_test" }, mockFetch);
		expect(status.reachable).toBe(true);
		expect(status.accountsTotal).toBe(1);
		expect(status.accountsReady).toBe(1);
		expect(status.accounts[0]?.label).toBe("Akun Muse 1");
	});

	it("posts imported cookies to /admin/accounts", async () => {
		const mockFetch = vi.fn(async () => {
			return new Response(
				JSON.stringify({
					added: [{ id: "acc-2", label: "Muse 2", cookie_count: 3 }],
					warning: "",
				}),
				{ status: 200 },
			);
		}) as unknown as typeof fetch;

		const result = await addMusangAccountCookies(
			{ label: "Muse 2", cookies: { hatch_sess: "token" }, expires: {} },
			{ rootUrl: "http://127.0.0.1:18610", apiKey: "m2a_test" },
			mockFetch,
		);
		expect(result.ok).toBe(true);
		expect(result.account?.id).toBe("acc-2");
		expect(result.account?.cookieCount).toBe(3);
	});

	it("parses socks5/http proxy URLs and rejects invalid formats", () => {
		expect(parseProxyUrl("")).toBeNull();
		expect(parseProxyUrl("socks5://alice:secret@1.2.3.4:1080")).toEqual({
			server: "socks5://1.2.3.4:1080",
			username: "alice",
			password: "secret",
		});
		expect(() => parseProxyUrl("not-a-proxy")).toThrow();
	});

	it("saves and tests per-account proxy via MusangAPI", async () => {
		const mockFetch = vi.fn(async (input: string | URL, init?: RequestInit) => {
			const url = String(input);
			if (url.endsWith("/admin/accounts/acc-1") && init?.method === "PATCH") {
				return new Response(JSON.stringify({ id: "acc-1" }), { status: 200 });
			}
			if (url.endsWith("/admin/accounts/acc-1/proxy/test") && init?.method === "POST") {
				return new Response(
					JSON.stringify({ ok: true, exit_ip: "203.0.113.9", proxy_reachable: true, session_ok: true }),
					{ status: 200 },
				);
			}
			return new Response("unexpected", { status: 404 });
		}) as unknown as typeof fetch;

		const saveRes = await saveMusangAccountProxy(
			"acc-1",
			"http://127.0.0.1:7890",
			{ rootUrl: "http://127.0.0.1:18610", apiKey: "m2a_test" },
			mockFetch,
		);
		expect(saveRes.ok).toBe(true);

		const testRes = await testMusangAccountProxy(
			"acc-1",
			"http://127.0.0.1:7890",
			{ rootUrl: "http://127.0.0.1:18610", apiKey: "m2a_test" },
			mockFetch,
		);
		expect(testRes.ok).toBe(true);
		expect(testRes.exitIp).toBe("203.0.113.9");
	});

	it("deletes an account via MusangAPI DELETE endpoint", async () => {
		const mockFetch = vi.fn(async (input: string | URL, init?: RequestInit) => {
			if (String(input).endsWith("/admin/accounts/acc-1") && init?.method === "DELETE") {
				return new Response(JSON.stringify({ ok: true }), { status: 200 });
			}
			return new Response("not found", { status: 404 });
		}) as unknown as typeof fetch;

		const delRes = await deleteMusangAccount(
			"acc-1",
			{ rootUrl: "http://127.0.0.1:18610", apiKey: "m2a_test" },
			mockFetch,
		);
		expect(delRes.ok).toBe(true);
	});
});
