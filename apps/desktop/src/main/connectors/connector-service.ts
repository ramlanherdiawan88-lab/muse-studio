import fs from "node:fs";
import path from "node:path";
import { app, type BrowserWindow, safeStorage } from "electron";
import {
	CONNECTOR_CATALOG,
	type ConnectorActionResult,
	type ConnectorId,
	type ConnectorOAuthCredentialsInput,
	type ConnectorStatus,
} from "../../shared/connectors.js";
import { runConnectorOAuthFlow } from "./connector-oauth.js";

interface StoredConnectorRecord {
	encryptedToken?: string;
	plainToken?: string;
	encryptedRefreshToken?: string;
	plainRefreshToken?: string;
	oauthClientId?: string;
	accountLabel?: string;
	lastCheckedAt?: number;
	lastError?: string;
}

type StoredConnectorsFile = Partial<Record<ConnectorId, StoredConnectorRecord>>;

function defaultStorePath(): string {
	return path.join(app.getPath("userData"), "connectors.json");
}

function encryptToken(token: string): Pick<StoredConnectorRecord, "encryptedToken" | "plainToken"> {
	try {
		if (safeStorage?.isEncryptionAvailable()) {
			return { encryptedToken: safeStorage.encryptString(token).toString("base64") };
		}
	} catch {
		// Fall back to plain storage when safeStorage is unavailable (e.g. headless tests).
	}
	return { plainToken: token };
}

function decryptToken(record: StoredConnectorRecord | undefined): string | undefined {
	if (!record) return undefined;
	if (record.encryptedToken) {
		try {
			if (safeStorage?.isEncryptionAvailable()) {
				return safeStorage.decryptString(Buffer.from(record.encryptedToken, "base64"));
			}
		} catch {
			return undefined;
		}
	}
	return record.plainToken;
}

function readStore(storePath: string): StoredConnectorsFile {
	if (!fs.existsSync(storePath)) return {};
	try {
		const raw = fs.readFileSync(storePath, "utf8");
		const parsed = JSON.parse(raw) as unknown;
		return parsed && typeof parsed === "object" ? (parsed as StoredConnectorsFile) : {};
	} catch {
		return {};
	}
}

function writeStore(storePath: string, data: StoredConnectorsFile): void {
	fs.mkdirSync(path.dirname(storePath), { recursive: true });
	fs.writeFileSync(storePath, JSON.stringify(data, null, 2), "utf8");
}

function toStatus(id: ConnectorId, record: StoredConnectorRecord | undefined, hasToken: boolean): ConnectorStatus {
	const meta = CONNECTOR_CATALOG.find((item) => item.id === id);
	return {
		id,
		name: meta?.name ?? id,
		connected: hasToken,
		...(record?.accountLabel ? { accountLabel: record.accountLabel } : {}),
		...(typeof record?.lastCheckedAt === "number" ? { lastCheckedAt: record.lastCheckedAt } : {}),
		...(record?.lastError ? { lastError: record.lastError } : {}),
		...(record?.oauthClientId ? { oauthClientId: record.oauthClientId } : {}),
		...(record?.encryptedRefreshToken || record?.plainRefreshToken ? { hasRefreshToken: true } : {}),
	};
}

export async function verifyConnectorToken(
	id: ConnectorId,
	token: string,
	fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; accountLabel?: string; error?: string }> {
	const headers: Record<string, string> = {
		Authorization: `Bearer ${token}`,
		Accept: "application/json",
	};
	let url: string;
	switch (id) {
		case "github":
			url = "https://api.github.com/user";
			headers["User-Agent"] = "Muse-Studio-Desktop";
			break;
		case "google-drive":
		case "youtube":
			url = "https://www.googleapis.com/oauth2/v3/userinfo";
			break;
		case "canva":
			url = "https://api.canva.com/rest/v1/users/me";
			break;
		case "facebook":
		case "instagram":
			url = "https://graph.facebook.com/me?fields=id,name";
			break;
		case "threads":
			url = "https://graph.threads.net/v1.0/me?fields=id,username";
			break;
	}

	try {
		const res = await fetchImpl(url, { headers });
		if (!res.ok) {
			return { ok: false, error: `HTTP ${res.status}` };
		}
		const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
		const label =
			(typeof body.login === "string" && `@${body.login}`) ||
			(typeof body.username === "string" && `@${body.username}`) ||
			(typeof body.email === "string" && body.email) ||
			(typeof body.name === "string" && body.name) ||
			(typeof body.display_name === "string" && body.display_name) ||
			"Connected";
		return { ok: true, accountLabel: label };
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}

export function readConnectorAccessToken(id: ConnectorId, storePath: string = defaultStorePath()): string | undefined {
	const store = readStore(storePath);
	return decryptToken(store[id]);
}

export function listConnectors(storePath: string = defaultStorePath()): ConnectorStatus[] {
	const store = readStore(storePath);
	return CONNECTOR_CATALOG.map((item) => {
		const record = store[item.id];
		const token = decryptToken(record);
		return toStatus(item.id, record, Boolean(token));
	});
}

export async function connectConnector(
	id: ConnectorId,
	token: string,
	options: { accountLabel?: string; storePath?: string; fetchImpl?: typeof fetch } = {},
): Promise<ConnectorActionResult> {
	const trimmed = token.trim();
	if (!trimmed) {
		return { ok: false, error: "Token tidak boleh kosong." };
	}
	const storePath = options.storePath ?? defaultStorePath();
	const verified = await verifyConnectorToken(id, trimmed, options.fetchImpl);
	if (!verified.ok) {
		return { ok: false, error: `Verifikasi ${id} gagal: ${verified.error ?? "token tidak valid"}` };
	}

	const store = readStore(storePath);
	const record: StoredConnectorRecord = {
		...encryptToken(trimmed),
		accountLabel: options.accountLabel?.trim() || verified.accountLabel,
		lastCheckedAt: Date.now(),
	};
	store[id] = record;
	writeStore(storePath, store);

	return { ok: true, status: toStatus(id, record, true) };
}

export async function testConnector(
	id: ConnectorId,
	options: { storePath?: string; fetchImpl?: typeof fetch } = {},
): Promise<ConnectorActionResult> {
	const storePath = options.storePath ?? defaultStorePath();
	const store = readStore(storePath);
	const existing = store[id];
	const token = decryptToken(existing);
	if (!token) {
		return { ok: false, error: "Akun belum terhubung." };
	}
	const verified = await verifyConnectorToken(id, token, options.fetchImpl);
	const updated: StoredConnectorRecord = {
		...existing,
		...(verified.accountLabel ? { accountLabel: verified.accountLabel } : {}),
		lastCheckedAt: Date.now(),
		...(verified.ok ? { lastError: undefined } : { lastError: verified.error }),
	};
	store[id] = updated;
	writeStore(storePath, store);
	if (!verified.ok) {
		return { ok: false, status: toStatus(id, updated, true), error: verified.error };
	}
	return { ok: true, status: toStatus(id, updated, true) };
}

export function disconnectConnector(id: ConnectorId, storePath: string = defaultStorePath()): ConnectorActionResult {
	const store = readStore(storePath);
	delete store[id];
	writeStore(storePath, store);
	return { ok: true, status: toStatus(id, undefined, false) };
}

export async function startConnectorOAuth(
	id: ConnectorId,
	credentials: ConnectorOAuthCredentialsInput,
	parentWindow: BrowserWindow | null,
	options: { storePath?: string; fetchImpl?: typeof fetch } = {},
): Promise<ConnectorActionResult> {
	const oauthResult = await runConnectorOAuthFlow(id, credentials, parentWindow);
	if (oauthResult.cancelled) {
		return { ok: false, error: "Login OAuth dibatalkan." };
	}
	if (!oauthResult.ok || !oauthResult.accessToken) {
		return { ok: false, error: oauthResult.error || "Login OAuth gagal." };
	}

	const storePath = options.storePath ?? defaultStorePath();
	const verified = await verifyConnectorToken(id, oauthResult.accessToken, options.fetchImpl);
	const store = readStore(storePath);
	const encRefresh = oauthResult.refreshToken ? encryptToken(oauthResult.refreshToken) : undefined;
	const record: StoredConnectorRecord = {
		...encryptToken(oauthResult.accessToken),
		...(encRefresh?.encryptedToken ? { encryptedRefreshToken: encRefresh.encryptedToken } : {}),
		...(encRefresh?.plainToken ? { plainRefreshToken: encRefresh.plainToken } : {}),
		oauthClientId: credentials.clientId.trim(),
		accountLabel: verified.accountLabel || "Connected",
		lastCheckedAt: Date.now(),
		...(verified.ok ? {} : { lastError: verified.error }),
	};
	store[id] = record;
	writeStore(storePath, store);
	return { ok: true, status: toStatus(id, record, true) };
}
