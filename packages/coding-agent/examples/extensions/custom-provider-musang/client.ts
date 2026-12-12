/**
 * HTTP client for MusangAPI (GemuseAPI) health, model, and multi-account admin endpoints.
 */

import { MUSANG_API_KEY_ENV_VAR, resolveMusangApiKey, resolveMusangRootUrl } from "./config.js";

export interface MusangAccountSummary {
	id: string;
	name?: string;
	email?: string;
	status?: string;
	enabled?: boolean;
	busy?: boolean;
	proxy?: string | null;
	last_error?: string | null;
	[key: string]: unknown;
}

export interface MusangAdminStatus {
	ok?: boolean;
	accounts_total?: number;
	accounts_ready?: number;
	active_tasks?: number;
	[key: string]: unknown;
}

export interface MusangHealthResult {
	ok: boolean;
	status: number;
	body: unknown;
}

export interface MusangClientOptions {
	rootUrl?: string;
	apiKey?: string;
	timeoutMs?: number;
	fetchImpl?: typeof fetch;
}

export class MusangClientError extends Error {
	readonly status?: number;
	readonly code: "missing_key" | "network" | "http";

	constructor(message: string, code: "missing_key" | "network" | "http", status?: number) {
		super(message);
		this.name = "MusangClientError";
		this.code = code;
		this.status = status;
	}
}

export class MusangClient {
	private readonly rootUrl: string;
	private readonly apiKeyOverride?: string;
	private readonly timeoutMs: number;
	private readonly fetchImpl: typeof fetch;

	constructor(options: MusangClientOptions = {}) {
		this.rootUrl = resolveMusangRootUrl(options.rootUrl);
		this.apiKeyOverride = options.apiKey;
		this.timeoutMs = options.timeoutMs ?? 15_000;
		this.fetchImpl = options.fetchImpl ?? fetch;
	}

	private requireApiKey(): string {
		const key = resolveMusangApiKey({ apiKey: this.apiKeyOverride });
		if (!key) {
			throw new MusangClientError(
				`MusangAPI: ${MUSANG_API_KEY_ENV_VAR} belum diset. Isi dengan key m2a_... dari server MusangAPI.`,
				"missing_key",
			);
		}
		return key;
	}

	private async requestJson<T>(
		path: string,
		init: { method?: "GET" | "POST"; auth?: boolean } = {},
	): Promise<{ status: number; data: T }> {
		const headers: Record<string, string> = { Accept: "application/json" };
		if (init.auth !== false) {
			headers.Authorization = `Bearer ${this.requireApiKey()}`;
		}

		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), this.timeoutMs);

		let response: Response;
		try {
			response = await this.fetchImpl(`${this.rootUrl}${path}`, {
				method: init.method ?? "GET",
				headers,
				signal: controller.signal,
			});
		} catch (err) {
			const detail = err instanceof Error ? err.message : String(err);
			throw new MusangClientError(`Gagal menghubungi MusangAPI di ${this.rootUrl}: ${detail}`, "network");
		} finally {
			clearTimeout(timer);
		}

		let parsed: unknown = null;
		const text = await response.text();
		if (text.length > 0) {
			try {
				parsed = JSON.parse(text);
			} catch {
				parsed = text;
			}
		}

		if (!response.ok) {
			throw new MusangClientError(
				`MusangAPI ${path} mengembalikan HTTP ${response.status}`,
				"http",
				response.status,
			);
		}

		return { status: response.status, data: parsed as T };
	}

	/** Public health check (`/healthz`, does not require API key). */
	async checkHealth(): Promise<MusangHealthResult> {
		const { status, data } = await this.requestJson<unknown>("/healthz", { auth: false });
		return { ok: status >= 200 && status < 300, status, body: data };
	}

	/** Public readiness check (`/readyz`, does not require API key). */
	async checkReady(): Promise<MusangHealthResult> {
		const { status, data } = await this.requestJson<unknown>("/readyz", { auth: false });
		return { ok: status >= 200 && status < 300, status, body: data };
	}

	/** Fetch overall server & pool status (`GET /admin/status`). */
	async getAdminStatus(): Promise<MusangAdminStatus> {
		const { data } = await this.requestJson<MusangAdminStatus>("/admin/status");
		return data;
	}

	/** List all configured muse.ai accounts in MusangAPI (`GET /admin/accounts`). */
	async listAccounts(): Promise<MusangAccountSummary[]> {
		const { data } = await this.requestJson<MusangAccountSummary[] | { accounts?: MusangAccountSummary[] }>(
			"/admin/accounts",
		);
		if (Array.isArray(data)) {
			return data;
		}
		return Array.isArray(data?.accounts) ? data.accounts : [];
	}

	/** Trigger a live session test for one account (`POST /admin/accounts/{aid}/test`). */
	async testAccount(accountId: string): Promise<unknown> {
		const encodedId = encodeURIComponent(accountId);
		const { data } = await this.requestJson<unknown>(`/admin/accounts/${encodedId}/test`, {
			method: "POST",
		});
		return data;
	}

	/** Trigger keepalive across accounts (`POST /admin/accounts/keepalive`). */
	async keepaliveAll(): Promise<unknown> {
		const { data } = await this.requestJson<unknown>("/admin/accounts/keepalive", {
			method: "POST",
		});
		return data;
	}
}
