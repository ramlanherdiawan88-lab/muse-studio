import fs from "node:fs";
import path from "node:path";
import { BrowserWindow, dialog, session } from "electron";
import type {
	MusangAccountInfo,
	MusangAccountProxyInfo,
	MusangBrowserLiveStatus,
	MusangConnectionDefaults,
	MusangLoginResult,
	MusangMediaItem,
	MusangMediaListResult,
	MusangPoolStatus,
	MusangProxyTestResult,
	MusangSaveCodeRequest,
	MusangSaveFileResult,
	MusangSaveProxyResult,
	MusangTestAccountResult,
} from "../../shared/musang.js";

const DEFAULT_MUSANG_ROOT_URL = "http://127.0.0.1:18610";
const MUSE_LOGIN_URL = "https://muse.ai/";
const ESSENTIAL_COOKIE_NAME = "hatch_sess";
const COOKIE_POLL_INTERVAL_MS = 1200;

export interface MusangResolvedConfig {
	rootUrl: string;
	apiKey: string;
}

export interface ElectronCookieLike {
	name: string;
	value: string;
	expirationDate?: number;
}

/** Parse key=value pairs from a `.env` file without mutating `process.env`. */
export function parseDotEnv(content: string): Record<string, string> {
	const result: Record<string, string> = {};
	for (const rawLine of content.split(/\r?\n/)) {
		const line = rawLine.trim();
		if (!line || line.startsWith("#")) continue;
		const eqIdx = line.indexOf("=");
		if (eqIdx <= 0) continue;
		const key = line.slice(0, eqIdx).trim();
		let value = line.slice(eqIdx + 1).trim();
		if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
			value = value.slice(1, -1);
		}
		result[key] = value;
	}
	return result;
}

/** Locate `MusangAPI-main/.env` relative to env override or workspace siblings. */
function findMusangEnvFile(cwd: string = process.cwd()): string | undefined {
	const candidates: string[] = [];
	if (process.env.MUSANG_DIR) {
		candidates.push(path.join(path.resolve(process.env.MUSANG_DIR), ".env"));
	}
	let current = path.resolve(cwd);
	for (let i = 0; i < 4; i++) {
		candidates.push(path.join(current, "MusangAPI-main", ".env"));
		candidates.push(path.join(current, "..", "MusangAPI-main", ".env"));
		const parent = path.dirname(current);
		if (parent === current) break;
		current = parent;
	}
	return candidates.find((candidate) => fs.existsSync(candidate));
}

export function resolveMusangConfig(cwd: string = process.cwd()): MusangResolvedConfig {
	const envFilePath = findMusangEnvFile(cwd);
	const fileEnv = envFilePath ? parseDotEnv(fs.readFileSync(envFilePath, "utf8")) : {};

	const rawBase =
		process.env.MUSANG_BASE_URL ||
		process.env.MUSE2API_BASE_URL ||
		(fileEnv.MUSE2API_PORT ? `http://127.0.0.1:${fileEnv.MUSE2API_PORT}` : DEFAULT_MUSANG_ROOT_URL);
	const rootUrl = rawBase.trim().replace(/\/+$/, "").replace(/\/v1$/i, "") || DEFAULT_MUSANG_ROOT_URL;
	const apiKey = (process.env.MUSE2API_KEY || fileEnv.MUSE2API_KEY || "").trim();

	return { rootUrl, apiKey };
}

/** Convert Electron cookies into MusangAPI's `{ cookies, expires }` payload. */
export function buildMusangCookiePayload(cookieList: readonly ElectronCookieLike[]): {
	hasEssential: boolean;
	cookies: Record<string, string>;
	expires: Record<string, number>;
} {
	const cookies: Record<string, string> = {};
	const expires: Record<string, number> = {};
	for (const cookie of cookieList) {
		if (!cookie.name || !cookie.value) continue;
		cookies[cookie.name] = cookie.value;
		if (
			typeof cookie.expirationDate === "number" &&
			Number.isFinite(cookie.expirationDate) &&
			cookie.expirationDate > 0
		) {
			expires[cookie.name] = Math.floor(cookie.expirationDate);
		}
	}
	return {
		hasEssential: Boolean(cookies[ESSENTIAL_COOKIE_NAME]),
		cookies,
		expires,
	};
}

export interface ParsedProxyConfig {
	server: string;
	username?: string;
	password?: string;
}

const SUPPORTED_PROXY_PROTOCOLS = new Set(["http:", "https:", "socks4:", "socks5:"]);

/**
 * Parse a proxy URL (`http://user:pass@host:port` or `socks5://host:port`) into
 * MusangAPI's `AccountProxy` payload. Returns `null` when `rawUrl` is blank.
 */
export function parseProxyUrl(rawUrl: string): ParsedProxyConfig | null {
	const trimmed = rawUrl.trim();
	if (!trimmed) return null;
	let parsed: URL;
	try {
		parsed = new URL(trimmed);
	} catch {
		throw new Error("Format proxy tidak valid. Contoh: socks5://127.0.0.1:1080 atau http://user:pass@ip:port");
	}
	if (!SUPPORTED_PROXY_PROTOCOLS.has(parsed.protocol) || !parsed.hostname || !parsed.port) {
		throw new Error("Proxy harus menyertakan protokol (http/https/socks4/socks5), host, dan port.");
	}
	const result: ParsedProxyConfig = {
		server: `${parsed.protocol}//${parsed.host}`,
	};
	if (parsed.username) {
		result.username = decodeURIComponent(parsed.username);
	}
	if (parsed.password) {
		result.password = decodeURIComponent(parsed.password);
	}
	return result;
}

function normalizeProxyInfo(raw: unknown): MusangAccountProxyInfo | null {
	if (!raw || typeof raw !== "object") return null;
	const obj = raw as Record<string, unknown>;
	if (typeof obj.server !== "string" || !obj.server) return null;
	return {
		server: obj.server,
		username: typeof obj.username === "string" && obj.username ? obj.username : undefined,
		hasPassword: Boolean(obj.has_password),
	};
}

function normalizeAccount(raw: Record<string, unknown>, index: number): MusangAccountInfo {
	const id = String(raw.id ?? raw.aid ?? `acc-${index + 1}`);
	const label = String(raw.label ?? raw.name ?? raw.email ?? id);
	const enabled = raw.enabled !== false;
	const status = String(raw.status ?? (enabled ? "ready" : "disabled"));
	const busy = Boolean(raw.busy);
	const proxyStatus =
		raw.proxy_status && typeof raw.proxy_status === "object" ? (raw.proxy_status as Record<string, unknown>) : null;
	return {
		id,
		label,
		status,
		enabled,
		busy,
		cookieCount: typeof raw.cookie_count === "number" ? raw.cookie_count : undefined,
		expiresAt: (raw.expires_at as string | number | null | undefined) ?? null,
		lastError: (raw.last_error as string | null | undefined) ?? null,
		proxy: normalizeProxyInfo(raw.proxy),
		proxyExitIp: typeof proxyStatus?.exit_ip === "string" ? proxyStatus.exit_ip : null,
	};
}

export async function fetchMusangPoolStatus(
	config: MusangResolvedConfig = resolveMusangConfig(),
	fetchImpl: typeof fetch = fetch,
): Promise<MusangPoolStatus> {
	const apiKeyConfigured = config.apiKey.length > 0;
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 2500);

	try {
		const healthRes = await fetchImpl(`${config.rootUrl}/healthz`, { signal: controller.signal });
		if (!healthRes.ok) {
			return {
				reachable: false,
				baseUrl: config.rootUrl,
				apiKeyConfigured,
				accounts: [],
				accountsReady: 0,
				accountsTotal: 0,
				error: `HTTP ${healthRes.status}`,
			};
		}
	} catch (err) {
		clearTimeout(timer);
		return {
			reachable: false,
			baseUrl: config.rootUrl,
			apiKeyConfigured,
			accounts: [],
			accountsReady: 0,
			accountsTotal: 0,
			error: err instanceof Error ? err.message : String(err),
		};
	} finally {
		clearTimeout(timer);
	}

	if (!apiKeyConfigured) {
		return {
			reachable: true,
			baseUrl: config.rootUrl,
			apiKeyConfigured: false,
			accounts: [],
			accountsReady: 0,
			accountsTotal: 0,
			error: "MUSE2API_KEY belum ditemukan",
		};
	}

	try {
		const res = await fetchImpl(`${config.rootUrl}/admin/accounts`, {
			headers: { Authorization: `Bearer ${config.apiKey}` },
		});
		if (!res.ok) {
			return {
				reachable: true,
				baseUrl: config.rootUrl,
				apiKeyConfigured: true,
				accounts: [],
				accountsReady: 0,
				accountsTotal: 0,
				error: `GET /admin/accounts HTTP ${res.status}`,
			};
		}
		const body = (await res.json()) as Array<Record<string, unknown>> | { accounts?: Array<Record<string, unknown>> };
		const rawAccounts = Array.isArray(body) ? body : Array.isArray(body?.accounts) ? body.accounts : [];
		const accounts = rawAccounts.map(normalizeAccount);
		const accountsReady = accounts.filter(
			(acc) => acc.enabled && acc.status !== "error" && acc.status !== "expired",
		).length;
		return {
			reachable: true,
			baseUrl: config.rootUrl,
			apiKeyConfigured: true,
			accounts,
			accountsReady,
			accountsTotal: accounts.length,
		};
	} catch (err) {
		return {
			reachable: true,
			baseUrl: config.rootUrl,
			apiKeyConfigured: true,
			accounts: [],
			accountsReady: 0,
			accountsTotal: 0,
			error: err instanceof Error ? err.message : String(err),
		};
	}
}

export async function addMusangAccountCookies(
	payload: { label: string; cookies: Record<string, string>; expires: Record<string, number> },
	config: MusangResolvedConfig = resolveMusangConfig(),
	fetchImpl: typeof fetch = fetch,
): Promise<MusangLoginResult> {
	if (!config.apiKey) {
		return { ok: false, error: "MUSE2API_KEY belum diset atau tidak ditemukan di MusangAPI-main/.env" };
	}
	try {
		const res = await fetchImpl(`${config.rootUrl}/admin/accounts`, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${config.apiKey}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				label: payload.label,
				cookies: payload.cookies,
				expires: payload.expires,
			}),
		});
		const data = (await res.json().catch(() => ({}))) as {
			added?: Array<{ id?: string; label?: string; cookie_count?: number }>;
			warning?: string;
			detail?: string;
		};
		if (!res.ok) {
			return { ok: false, error: data.detail || `MusangAPI HTTP ${res.status}` };
		}
		const first = data.added?.[0];
		return {
			ok: true,
			account: {
				id: first?.id ?? "unknown",
				label: first?.label ?? payload.label,
				cookieCount: first?.cookie_count ?? Object.keys(payload.cookies).length,
			},
			warning: data.warning || undefined,
		};
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}

export async function testMusangAccount(
	accountId: string,
	config: MusangResolvedConfig = resolveMusangConfig(),
	fetchImpl: typeof fetch = fetch,
): Promise<MusangTestAccountResult> {
	if (!config.apiKey) {
		return { ok: false, error: "MUSE2API_KEY belum ditemukan" };
	}
	try {
		const res = await fetchImpl(`${config.rootUrl}/admin/accounts/${encodeURIComponent(accountId)}/test`, {
			method: "POST",
			headers: { Authorization: `Bearer ${config.apiKey}` },
		});
		const data = (await res.json().catch(() => ({}))) as { detail?: string; status?: string; message?: string };
		if (!res.ok) {
			return { ok: false, error: data.detail || `HTTP ${res.status}` };
		}
		return { ok: true, message: data.message || data.status || "OK" };
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}

export async function deleteMusangAccount(
	accountId: string,
	config: MusangResolvedConfig = resolveMusangConfig(),
	fetchImpl: typeof fetch = fetch,
): Promise<MusangTestAccountResult> {
	if (!config.apiKey) {
		return { ok: false, error: "MUSE2API_KEY belum ditemukan" };
	}
	try {
		const res = await fetchImpl(`${config.rootUrl}/admin/accounts/${encodeURIComponent(accountId)}`, {
			method: "DELETE",
			headers: { Authorization: `Bearer ${config.apiKey}` },
		});
		const data = (await res.json().catch(() => ({}))) as { detail?: string; message?: string };
		if (!res.ok) {
			return { ok: false, error: data.detail || `HTTP ${res.status}` };
		}
		return { ok: true, message: data.message || "Deleted" };
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}

export async function saveMusangAccountProxy(
	accountId: string,
	proxyUrl: string,
	config: MusangResolvedConfig = resolveMusangConfig(),
	fetchImpl: typeof fetch = fetch,
): Promise<MusangSaveProxyResult> {
	if (!config.apiKey) {
		return { ok: false, error: "MUSE2API_KEY belum ditemukan" };
	}
	let proxyPayload: ParsedProxyConfig | null;
	try {
		proxyPayload = parseProxyUrl(proxyUrl);
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
	try {
		const res = await fetchImpl(`${config.rootUrl}/admin/accounts/${encodeURIComponent(accountId)}`, {
			method: "PATCH",
			headers: {
				Authorization: `Bearer ${config.apiKey}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({ proxy: proxyPayload }),
		});
		const data = (await res.json().catch(() => ({}))) as { detail?: string };
		if (!res.ok) {
			return { ok: false, error: data.detail || `HTTP ${res.status}` };
		}
		return { ok: true };
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}

export async function testMusangAccountProxy(
	accountId: string,
	proxyUrl?: string,
	config: MusangResolvedConfig = resolveMusangConfig(),
	fetchImpl: typeof fetch = fetch,
): Promise<MusangProxyTestResult> {
	if (!config.apiKey) {
		return { ok: false, error: "MUSE2API_KEY belum ditemukan" };
	}
	let proxyPayload: ParsedProxyConfig | null = null;
	if (typeof proxyUrl === "string" && proxyUrl.trim().length > 0) {
		try {
			proxyPayload = parseProxyUrl(proxyUrl);
		} catch (err) {
			return { ok: false, error: err instanceof Error ? err.message : String(err) };
		}
	}
	try {
		const res = await fetchImpl(`${config.rootUrl}/admin/accounts/${encodeURIComponent(accountId)}/proxy/test`, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${config.apiKey}`,
				...(proxyPayload ? { "Content-Type": "application/json" } : {}),
			},
			...(proxyPayload ? { body: JSON.stringify({ proxy: proxyPayload }) } : {}),
		});
		const data = (await res.json().catch(() => ({}))) as {
			ok?: boolean;
			exit_ip?: string | null;
			proxy_reachable?: boolean;
			session_ok?: boolean | null;
			message?: string;
			detail?: string;
		};
		if (!res.ok) {
			return { ok: false, error: data.detail || data.message || `HTTP ${res.status}` };
		}
		return {
			ok: Boolean(data.ok),
			exitIp: data.exit_ip ?? null,
			proxyReachable: Boolean(data.proxy_reachable),
			sessionOk: data.session_ok ?? null,
			message: data.message,
			error: data.ok ? undefined : data.message,
		};
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}

export function getMusangConnectionDefaults(
	config: MusangResolvedConfig = resolveMusangConfig(),
): MusangConnectionDefaults {
	return {
		providerName: "musang",
		baseUrl: `${config.rootUrl}/v1`,
		apiKey: config.apiKey,
	};
}

let activeLoginWindow: BrowserWindow | null = null;

/**
 * Open an isolated Electron login window to `https://muse.ai/`, wait for the
 * `hatch_sess` session cookie, and import it straight into MusangAPI.
 */
export async function loginMusangAccountInWindow(
	parentWindow: BrowserWindow | null,
	label?: string,
): Promise<MusangLoginResult> {
	if (activeLoginWindow && !activeLoginWindow.isDestroyed()) {
		activeLoginWindow.focus();
		return { ok: false, error: "Jendela login Muse AI sudah terbuka." };
	}

	const config = resolveMusangConfig();
	if (!config.apiKey) {
		return {
			ok: false,
			error: "MUSE2API_KEY belum ditemukan. Pastikan MusangAPI-main/.env ada atau jalankan dengan bun run dev:with-musang.",
		};
	}

	// Ephemeral non-persistent partition so each login starts completely clean for multi-account use.
	const partition = `musang-login-${Date.now()}`;
	const loginSession = session.fromPartition(partition, { cache: false });

	return new Promise<MusangLoginResult>((resolve) => {
		let settled = false;
		let pollTimer: NodeJS.Timeout | null = null;
		let importing = false;

		const loginWindow = new BrowserWindow({
			width: 960,
			height: 740,
			parent: parentWindow && !parentWindow.isDestroyed() ? parentWindow : undefined,
			title: "Login Muse AI — Open Vetta",
			autoHideMenuBar: true,
			webPreferences: {
				partition,
				nodeIntegration: false,
				contextIsolation: true,
			},
		});
		activeLoginWindow = loginWindow;

		const cleanup = async () => {
			if (pollTimer) {
				clearInterval(pollTimer);
				pollTimer = null;
			}
			if (activeLoginWindow === loginWindow) {
				activeLoginWindow = null;
			}
			try {
				await loginSession.clearStorageData();
			} catch {
				// Best-effort cleanup of ephemeral login session
			}
		};

		const finish = async (result: MusangLoginResult) => {
			if (settled) return;
			settled = true;
			await cleanup();
			if (!loginWindow.isDestroyed()) {
				loginWindow.close();
			}
			resolve(result);
		};

		const checkAndImport = async () => {
			if (settled || importing || loginWindow.isDestroyed()) return;
			try {
				const cookieList = await loginSession.cookies.get({ domain: "muse.ai" });
				const payload = buildMusangCookiePayload(cookieList);
				if (!payload.hasEssential) return;

				importing = true;
				const accountLabel = label?.trim() || `Muse (${new Date().toLocaleTimeString()})`;
				const result = await addMusangAccountCookies(
					{ label: accountLabel, cookies: payload.cookies, expires: payload.expires },
					config,
				);
				await finish(result);
			} catch {
				importing = false;
			}
		};

		loginWindow.on("closed", () => {
			if (!settled) {
				settled = true;
				void cleanup();
				resolve({ ok: false, cancelled: true });
			}
		});

		loginWindow.webContents.on("did-finish-load", () => {
			void checkAndImport();
		});
		loginWindow.webContents.on("did-navigate", () => {
			void checkAndImport();
		});

		pollTimer = setInterval(() => {
			void checkAndImport();
		}, COOKIE_POLL_INTERVAL_MS);

		void loginWindow.loadURL(MUSE_LOGIN_URL);
	});
}

const LANGUAGE_EXT_MAP: Record<string, string> = {
	typescript: "ts",
	ts: "ts",
	tsx: "tsx",
	javascript: "js",
	js: "js",
	jsx: "jsx",
	python: "py",
	py: "py",
	html: "html",
	css: "css",
	scss: "scss",
	json: "json",
	markdown: "md",
	md: "md",
	bash: "sh",
	sh: "sh",
	shell: "sh",
	powershell: "ps1",
	ps1: "ps1",
	sql: "sql",
	yaml: "yml",
	yml: "yml",
	go: "go",
	rust: "rs",
	rs: "rs",
	swift: "swift",
	kotlin: "kt",
	java: "java",
};

export async function fetchMusangMediaList(
	config: MusangResolvedConfig = resolveMusangConfig(),
	fetchImpl: typeof fetch = fetch,
): Promise<MusangMediaListResult> {
	if (!config.apiKey) {
		return { ok: false, items: [], error: "MUSE2API_KEY not configured" };
	}
	try {
		const res = await fetchImpl(`${config.rootUrl}/admin/media`, {
			headers: { Authorization: `Bearer ${config.apiKey}` },
		});
		if (!res.ok) {
			return { ok: false, items: [], error: `MusangAPI HTTP ${res.status}` };
		}
		const data = (await res.json()) as {
			media?: Array<{
				name?: string;
				url?: string;
				bytes?: number;
				prompt?: string | null;
				mtime?: number;
				kind?: string;
				thumbnail_url?: string | null;
			}>;
		};
		const items: MusangMediaItem[] = (data.media ?? [])
			.filter((m): m is Required<Pick<typeof m, "name" | "url">> & typeof m => Boolean(m.name && m.url))
			.map((m) => ({
				name: m.name,
				url: m.url.startsWith("http") ? m.url : `${config.rootUrl}${m.url}`,
				bytes: Number(m.bytes ?? 0),
				prompt: m.prompt ?? null,
				mtime: Number(m.mtime ?? 0),
				kind: m.kind === "video" ? "video" : "image",
				thumbnailUrl: m.thumbnail_url
					? m.thumbnail_url.startsWith("http")
						? m.thumbnail_url
						: `${config.rootUrl}${m.thumbnail_url}`
					: null,
			}));
		return { ok: true, items };
	} catch (err) {
		return { ok: false, items: [], error: err instanceof Error ? err.message : String(err) };
	}
}

export async function saveMusangMediaToFolder(
	parentWindow: BrowserWindow | null,
	mediaName: string,
	defaultDir?: string,
	config: MusangResolvedConfig = resolveMusangConfig(),
): Promise<MusangSaveFileResult> {
	const safeName = path.basename(mediaName.trim());
	if (!safeName || safeName.includes("..")) {
		return { ok: false, error: "Invalid media filename" };
	}
	const pickerOpts: Electron.OpenDialogOptions = {
		properties: ["openDirectory", "createDirectory"],
		...(defaultDir && fs.existsSync(defaultDir) ? { defaultPath: defaultDir } : {}),
	};
	const picked = parentWindow
		? await dialog.showOpenDialog(parentWindow, pickerOpts)
		: await dialog.showOpenDialog(pickerOpts);
	if (picked.canceled || picked.filePaths.length === 0) {
		return { ok: false, cancelled: true };
	}
	const targetDir = picked.filePaths[0]!;
	const destPath = path.join(targetDir, safeName);
	try {
		const res = await fetch(`${config.rootUrl}/v1/media/${encodeURIComponent(safeName)}`);
		if (!res.ok) {
			return { ok: false, error: `MusangAPI HTTP ${res.status}` };
		}
		const buffer = Buffer.from(await res.arrayBuffer());
		await fs.promises.writeFile(destPath, buffer);
		return { ok: true, filePath: destPath };
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}

export async function saveCodeSnippetToFile(
	parentWindow: BrowserWindow | null,
	request: MusangSaveCodeRequest,
): Promise<MusangSaveFileResult> {
	const lang = (request.language ?? "").trim().toLowerCase();
	const ext = LANGUAGE_EXT_MAP[lang] ?? "txt";
	const baseName = `snippet.${ext}`;
	const defaultPath =
		request.defaultDir && fs.existsSync(request.defaultDir) ? path.join(request.defaultDir, baseName) : baseName;

	const saveOpts: Electron.SaveDialogOptions = {
		defaultPath,
	};
	const picked = parentWindow
		? await dialog.showSaveDialog(parentWindow, saveOpts)
		: await dialog.showSaveDialog(saveOpts);
	if (picked.canceled || !picked.filePath) {
		return { ok: false, cancelled: true };
	}
	try {
		await fs.promises.mkdir(path.dirname(picked.filePath), { recursive: true });
		await fs.promises.writeFile(picked.filePath, request.code, "utf8");
		return { ok: true, filePath: picked.filePath };
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}

export async function startMusangBrowserTask(
	task: string,
	config: MusangResolvedConfig = resolveMusangConfig(),
	fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; error?: string }> {
	if (!config.apiKey) {
		return { ok: false, error: "MUSE2API_KEY not configured" };
	}
	try {
		const res = await fetchImpl(`${config.rootUrl}/v1/browser/start`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${config.apiKey}`,
			},
			body: JSON.stringify({ task, headless: true }),
		});
		if (!res.ok) {
			return { ok: false, error: `MusangAPI HTTP ${res.status}` };
		}
		return { ok: true };
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}

export async function fetchMusangBrowserLiveStatus(
	config: MusangResolvedConfig = resolveMusangConfig(),
	fetchImpl: typeof fetch = fetch,
): Promise<MusangBrowserLiveStatus> {
	const empty: MusangBrowserLiveStatus = {
		ok: false,
		running: false,
		task: "",
		step: 0,
		url: "",
		result: "",
		urls: [],
		screenshotUrl: null,
		error: null,
	};
	if (!config.apiKey) {
		return { ...empty, error: "MUSE2API_KEY not configured" };
	}
	try {
		const res = await fetchImpl(`${config.rootUrl}/v1/browser/live`, {
			headers: { Authorization: `Bearer ${config.apiKey}` },
		});
		if (!res.ok) {
			return { ...empty, error: `MusangAPI HTTP ${res.status}` };
		}
		const data = (await res.json()) as Partial<MusangBrowserLiveStatus>;
		return {
			ok: true,
			running: Boolean(data.running),
			task: typeof data.task === "string" ? data.task : "",
			step: Number(data.step ?? 0),
			url: typeof data.url === "string" ? data.url : "",
			result: typeof data.result === "string" ? data.result : "",
			urls: Array.isArray(data.urls) ? data.urls.filter((u): u is string => typeof u === "string") : [],
			screenshotUrl: typeof data.screenshotUrl === "string" ? data.screenshotUrl : null,
			error: typeof data.error === "string" ? data.error : null,
		};
	} catch (err) {
		return { ...empty, error: err instanceof Error ? err.message : String(err) };
	}
}
