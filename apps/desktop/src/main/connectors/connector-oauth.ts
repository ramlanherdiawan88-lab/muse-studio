import crypto from "node:crypto";
import http from "node:http";
import { BrowserWindow } from "electron";
import {
	CONNECTOR_CATALOG,
	CONNECTOR_OAUTH_REDIRECT_URI,
	type ConnectorId,
	type ConnectorOAuthCredentialsInput,
} from "../../shared/connectors.js";

export interface OAuthProviderEndpoints {
	readonly authUrl: string;
	readonly tokenUrl: string;
	readonly usePkce: boolean;
}

const OAUTH_ENDPOINTS: Record<ConnectorId, OAuthProviderEndpoints> = {
	youtube: {
		authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
		tokenUrl: "https://oauth2.googleapis.com/token",
		usePkce: true,
	},
	"google-drive": {
		authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
		tokenUrl: "https://oauth2.googleapis.com/token",
		usePkce: true,
	},
	canva: {
		authUrl: "https://www.canva.com/api/oauth/authorize",
		tokenUrl: "https://api.canva.com/rest/v1/oauth/token",
		usePkce: true,
	},
	facebook: {
		authUrl: "https://www.facebook.com/v21.0/dialog/oauth",
		tokenUrl: "https://graph.facebook.com/v21.0/oauth/access_token",
		usePkce: false,
	},
	instagram: {
		authUrl: "https://www.facebook.com/v21.0/dialog/oauth",
		tokenUrl: "https://graph.facebook.com/v21.0/oauth/access_token",
		usePkce: false,
	},
	threads: {
		authUrl: "https://threads.net/oauth/authorize",
		tokenUrl: "https://graph.threads.net/oauth/access_token",
		usePkce: false,
	},
	github: {
		authUrl: "https://github.com/login/oauth/authorize",
		tokenUrl: "https://github.com/login/oauth/access_token",
		usePkce: false,
	},
};

export function createPkcePair(): { verifier: string; challenge: string } {
	const verifier = crypto.randomBytes(32).toString("base64url");
	const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
	return { verifier, challenge };
}

export function buildConnectorAuthUrl(
	id: ConnectorId,
	params: { clientId: string; state: string; codeChallenge?: string; redirectUri?: string },
): string {
	const descriptor = CONNECTOR_CATALOG.find((item) => item.id === id);
	const endpoints = OAUTH_ENDPOINTS[id];
	const url = new URL(endpoints.authUrl);
	url.searchParams.set("client_id", params.clientId);
	url.searchParams.set("redirect_uri", params.redirectUri ?? CONNECTOR_OAUTH_REDIRECT_URI);
	url.searchParams.set("response_type", "code");
	url.searchParams.set("state", params.state);
	if (descriptor && descriptor.oauthScopes.length > 0) {
		const sep = id === "facebook" || id === "instagram" || id === "threads" ? "," : " ";
		url.searchParams.set("scope", descriptor.oauthScopes.join(sep));
	}
	if (id === "youtube" || id === "google-drive") {
		url.searchParams.set("access_type", "offline");
		url.searchParams.set("prompt", "consent");
	}
	if (endpoints.usePkce && params.codeChallenge) {
		url.searchParams.set("code_challenge", params.codeChallenge);
		url.searchParams.set("code_challenge_method", "S256");
	}
	return url.toString();
}

export async function exchangeConnectorOAuthCode(
	id: ConnectorId,
	params: {
		code: string;
		clientId: string;
		clientSecret?: string;
		codeVerifier?: string;
		redirectUri?: string;
	},
	fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; accessToken?: string; refreshToken?: string; error?: string }> {
	const endpoints = OAUTH_ENDPOINTS[id];
	const body = new URLSearchParams({
		grant_type: "authorization_code",
		code: params.code,
		client_id: params.clientId,
		redirect_uri: params.redirectUri ?? CONNECTOR_OAUTH_REDIRECT_URI,
	});
	if (params.clientSecret) {
		body.set("client_secret", params.clientSecret);
	}
	if (endpoints.usePkce && params.codeVerifier) {
		body.set("code_verifier", params.codeVerifier);
	}

	try {
		const res = await fetchImpl(endpoints.tokenUrl, {
			method: "POST",
			headers: {
				"Content-Type": "application/x-www-form-urlencoded",
				Accept: "application/json",
			},
			body: body.toString(),
		});
		const data = (await res.json().catch(() => ({}))) as {
			access_token?: string;
			refresh_token?: string;
			error?: string;
			error_description?: string;
		};
		if (!res.ok || !data.access_token) {
			return {
				ok: false,
				error: data.error_description || data.error || `Token exchange HTTP ${res.status}`,
			};
		}
		return {
			ok: true,
			accessToken: data.access_token,
			refreshToken: data.refresh_token,
		};
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : String(err) };
	}
}

export async function runConnectorOAuthFlow(
	id: ConnectorId,
	credentials: ConnectorOAuthCredentialsInput,
	parentWindow: BrowserWindow | null,
): Promise<{ ok: boolean; cancelled?: boolean; accessToken?: string; refreshToken?: string; error?: string }> {
	const clientId = credentials.clientId.trim();
	if (!clientId) {
		return { ok: false, error: "Client ID wajib diisi untuk login OAuth." };
	}

	const state = crypto.randomBytes(16).toString("hex");
	const pkce = createPkcePair();
	const redirectUrl = new URL(CONNECTOR_OAUTH_REDIRECT_URI);
	const port = Number.parseInt(redirectUrl.port, 10) || 18619;
	const authUrl = buildConnectorAuthUrl(id, {
		clientId,
		state,
		codeChallenge: pkce.challenge,
		redirectUri: CONNECTOR_OAUTH_REDIRECT_URI,
	});

	return await new Promise((resolve) => {
		let settled = false;
		let authWin: BrowserWindow | null = null;

		const finish = (result: {
			ok: boolean;
			cancelled?: boolean;
			accessToken?: string;
			refreshToken?: string;
			error?: string;
		}) => {
			if (settled) return;
			settled = true;
			try {
				server.close();
			} catch {
				// Ignore server close errors
			}
			if (authWin && !authWin.isDestroyed()) {
				authWin.close();
			}
			resolve(result);
		};

		const server = http.createServer(async (req, res) => {
			try {
				const reqUrl = new URL(req.url ?? "/", CONNECTOR_OAUTH_REDIRECT_URI);
				if (reqUrl.pathname !== redirectUrl.pathname) {
					res.writeHead(404);
					res.end("Not found");
					return;
				}
				const returnedState = reqUrl.searchParams.get("state");
				const code = reqUrl.searchParams.get("code");
				const oauthError = reqUrl.searchParams.get("error_description") || reqUrl.searchParams.get("error");

				res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
				res.end(
					oauthError
						? "<h3>OAuth failed. You can close this window.</h3>"
						: "<h3>Connected! Returning to Muse Studio...</h3>",
				);

				if (oauthError) {
					finish({ ok: false, error: oauthError });
					return;
				}
				if (returnedState !== state || !code) {
					finish({ ok: false, error: "OAuth state mismatch atau authorization code tidak ditemukan." });
					return;
				}

				const exchanged = await exchangeConnectorOAuthCode(id, {
					code,
					clientId,
					clientSecret: credentials.clientSecret?.trim() || undefined,
					codeVerifier: pkce.verifier,
					redirectUri: CONNECTOR_OAUTH_REDIRECT_URI,
				});
				finish(exchanged);
			} catch (err) {
				finish({ ok: false, error: err instanceof Error ? err.message : String(err) });
			}
		});

		server.once("error", (err) => {
			finish({ ok: false, error: `Port OAuth callback (${port}) sedang dipakai: ${err.message}` });
		});

		server.listen(port, "127.0.0.1", () => {
			authWin = new BrowserWindow({
				width: 620,
				height: 760,
				parent: parentWindow && !parentWindow.isDestroyed() ? parentWindow : undefined,
				title: `Connect ${id} — Muse Studio`,
				autoHideMenuBar: true,
				webPreferences: {
					partition: `connector-oauth-${id}-${Date.now()}`,
					nodeIntegration: false,
					contextIsolation: true,
				},
			});
			authWin.on("closed", () => {
				if (!settled) {
					finish({ ok: false, cancelled: true });
				}
			});
			void authWin.loadURL(authUrl);
		});
	});
}
